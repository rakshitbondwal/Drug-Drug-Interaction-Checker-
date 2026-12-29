"""FastAPI backend for the synthetic DDI knowledge graph predictor."""

from contextlib import asynccontextmanager
import json
from pathlib import Path
from typing import Dict, List, Union

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import torch

from model import DDIPredictor


BASE_DIR = Path(__file__).resolve().parent
CHECKPOINT_PATH = BASE_DIR / "checkpoint.pt"
GRAPH_PATH = BASE_DIR / "graph.json"


class PredictRequest(BaseModel):
    """Request payload for DDI prediction (accepts drug IDs or names)."""

    drug_a: Union[int, str]
    drug_b: Union[int, str]


class DrugItem(BaseModel):
    id: int
    name: str


class EvidenceItem(BaseModel):
    drug: str
    neighbor: str
    type: str
    attention: float


class PredictResponse(BaseModel):
    drug_a: str
    drug_b: str
    probability: float
    verdict: str
    evidence: List[EvidenceItem]


# In-memory state populated at startup from saved artifacts
state: Dict[str, object] = {}


def load_artifacts() -> None:
    """Load saved graph and model checkpoint, and precompute GAT embeddings & attention."""
    if not CHECKPOINT_PATH.exists() or not GRAPH_PATH.exists():
        raise RuntimeError(
            "Model checkpoint or graph not found. Run 'python train.py' first."
        )

    with open(GRAPH_PATH, "r", encoding="utf-8") as f:
        graph = json.load(f)

    checkpoint = torch.load(CHECKPOINT_PATH, map_location="cpu", weights_only=True)

    entities = graph["entities"]
    triples = graph["triples"]
    drug_ids = graph["drug_ids"]

    id_to_entity = {ent["id"]: ent for ent in entities}
    drug_id_set = set(drug_ids)
    drug_name_to_id = {
        ent["name"].lower(): ent["id"] for ent in entities if ent["type"] == "drug"
    }

    model = DDIPredictor(
        num_entities=checkpoint["num_entities"],
        emb_dim=checkpoint["emb_dim"],
        gat_dim=checkpoint["gat_dim"],
    )
    model.load_state_dict(checkpoint["model_state_dict"])
    model.eval()

    edge_src = torch.tensor([t[0] for t in triples], dtype=torch.long)
    edge_dst = torch.tensor([t[2] for t in triples], dtype=torch.long)

    with torch.no_grad():
        refined_emb, alpha = model.encode_graph(edge_src, edge_dst)

    # Group attention-weighted neighbours by drug ID, sorted descending
    drug_neighbors: Dict[int, List[EvidenceItem]] = {did: [] for did in drug_ids}
    alpha_list = alpha.tolist()
    for idx, (src_id, _rel_id, dst_id) in enumerate(triples):
        if src_id in drug_neighbors:
            drug_ent = id_to_entity[src_id]
            nbr_ent = id_to_entity[dst_id]
            drug_neighbors[src_id].append(
                EvidenceItem(
                    drug=drug_ent["name"],
                    neighbor=nbr_ent["name"],
                    type=nbr_ent["type"],
                    attention=round(float(alpha_list[idx]), 4),
                )
            )

    for did in drug_neighbors:
        drug_neighbors[did].sort(key=lambda item: item.attention, reverse=True)

    state["drugs"] = [
        {"id": did, "name": id_to_entity[did]["name"]} for did in drug_ids
    ]
    state["drug_id_set"] = drug_id_set
    state["drug_name_to_id"] = drug_name_to_id
    state["id_to_entity"] = id_to_entity
    state["model"] = model
    state["refined_emb"] = refined_emb
    state["drug_neighbors"] = drug_neighbors
    state["metrics"] = checkpoint.get("metrics", {})


@asynccontextmanager
async def lifespan(_app: FastAPI):
    load_artifacts()
    yield


app = FastAPI(
    title="Synthetic DDI Predictor API",
    description="Knowledge graph embedding (TransE) + Single-Head GAT DDI prototype",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _resolve_drug_id(identifier: Union[int, str]) -> int:
    """Resolve a drug ID or name to a valid drug entity ID."""
    if isinstance(identifier, int):
        if identifier in state["drug_id_set"]:
            return identifier
        raise HTTPException(status_code=404, detail=f"Unknown drug id: {identifier}")

    cleaned = identifier.strip()
    if cleaned.isdigit() and int(cleaned) in state["drug_id_set"]:
        return int(cleaned)

    resolved = state["drug_name_to_id"].get(cleaned.lower())
    if resolved is None:
        raise HTTPException(status_code=404, detail=f"Unknown drug name: {identifier}")
    return resolved


@app.get("/health")
def health() -> Dict[str, object]:
    """Health check endpoint."""
    return {
        "status": "ok",
        "num_drugs": len(state.get("drugs", [])),
        "metrics": state.get("metrics", {}),
    }


@app.get("/drugs", response_model=List[DrugItem])
def get_drugs() -> List[Dict[str, object]]:
    """Return all available synthetic drugs."""
    return state["drugs"]


@app.post("/predict", response_model=PredictResponse)
def predict(req: PredictRequest) -> PredictResponse:
    """Predict interaction probability and top-4 GAT attention evidence for each drug."""
    id_a = _resolve_drug_id(req.drug_a)
    id_b = _resolve_drug_id(req.drug_b)

    if id_a == id_b:
        raise HTTPException(
            status_code=400, detail="drug_a and drug_b must be different drugs."
        )

    model: DDIPredictor = state["model"]
    refined_emb: torch.Tensor = state["refined_emb"]
    id_to_entity: Dict[int, Dict[str, object]] = state["id_to_entity"]
    drug_neighbors: Dict[int, List[EvidenceItem]] = state["drug_neighbors"]

    with torch.no_grad():
        logit = model.classifier(
            refined_emb[id_a].unsqueeze(0), refined_emb[id_b].unsqueeze(0)
        )
        prob = float(torch.sigmoid(logit).item())

    verdict = "Interacting" if prob >= 0.5 else "Non-interacting"
    evidence = drug_neighbors[id_a][:4] + drug_neighbors[id_b][:4]

    return PredictResponse(
        drug_a=str(id_to_entity[id_a]["name"]),
        drug_b=str(id_to_entity[id_b]["name"]),
        probability=round(prob, 4),
        verdict=verdict,
        evidence=evidence,
    )
