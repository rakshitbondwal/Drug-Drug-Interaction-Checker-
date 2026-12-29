"""Training pipeline for TransE + Single-Head GAT DDI predictor.

Trains TransE on the synthetic biomedical knowledge graph, initializes the GAT
node embeddings from TransE, trains the GAT + pair classifier on an 80/20 split,
prints evaluation metrics, and saves the model checkpoint and graph to disk.
"""

import json
from pathlib import Path
import random
import time

import numpy as np
from sklearn.metrics import (
    accuracy_score,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import train_test_split
import torch
import torch.nn as nn

from data import SEED, generate_synthetic_kg
from model import DDIPredictor, TransE


ARTIFACTS_DIR = Path(__file__).resolve().parent
CHECKPOINT_PATH = ARTIFACTS_DIR / "checkpoint.pt"
GRAPH_PATH = ARTIFACTS_DIR / "graph.json"


def set_seed(seed: int = SEED) -> None:
    """Fix random seeds for reproducibility."""
    random.seed(seed)
    np.random.seed(seed)
    torch.manual_seed(seed)


def corrupt_triples(
    pos_triples: torch.Tensor, num_entities: int
) -> torch.Tensor:
    """Generate negative triples by randomly corrupting either head or tail."""
    neg = pos_triples.clone()
    corrupt_tail = torch.rand(neg.size(0)) < 0.5
    random_entities = torch.randint(0, num_entities, (neg.size(0),))
    neg[corrupt_tail, 2] = random_entities[corrupt_tail]
    neg[~corrupt_tail, 0] = random_entities[~corrupt_tail]
    return neg


def train() -> None:
    """Run TransE pretraining, GAT + classifier training, evaluation, and saving."""
    start_time = time.time()
    set_seed(SEED)
    device = torch.device("cpu")

    kg = generate_synthetic_kg(seed=SEED)
    num_entities = len(kg.entities)
    num_relations = len(kg.relations)

    emb_dim = 64
    gat_dim = 64

    # ------------------------------------------------------------------
    # Stage 1: Train TransE knowledge graph embeddings
    # ------------------------------------------------------------------
    print("Stage 1: Training TransE embeddings...")
    pos_triples = torch.tensor(kg.triples, dtype=torch.long, device=device)
    transe = TransE(num_entities, num_relations, emb_dim=emb_dim).to(device)
    transe_opt = torch.optim.Adam(transe.parameters(), lr=0.01)

    for epoch in range(1, 201):
        transe.train()
        neg_triples = corrupt_triples(pos_triples, num_entities)
        loss = transe.margin_loss(pos_triples, neg_triples, margin=1.0)

        transe_opt.zero_grad()
        loss.backward()
        transe_opt.step()

        if epoch % 50 == 0:
            print(f"  TransE Epoch {epoch:3d}/200 | Margin Loss: {loss.item():.4f}")

    # ------------------------------------------------------------------
    # Stage 2: Train GAT + DDI Classifier on held-out split
    # ------------------------------------------------------------------
    print("\nStage 2: Training Single-Head GAT + DDI Classifier...")
    pair_array = np.array(kg.pairs, dtype=np.int64)
    labels = pair_array[:, 2]

    train_idx, test_idx = train_test_split(
        np.arange(len(pair_array)),
        test_size=0.2,
        stratify=labels,
        random_state=SEED,
    )

    train_a = torch.tensor(pair_array[train_idx, 0], dtype=torch.long, device=device)
    train_b = torch.tensor(pair_array[train_idx, 1], dtype=torch.long, device=device)
    train_y = torch.tensor(pair_array[train_idx, 2], dtype=torch.float32, device=device)

    test_a = torch.tensor(pair_array[test_idx, 0], dtype=torch.long, device=device)
    test_b = torch.tensor(pair_array[test_idx, 1], dtype=torch.long, device=device)
    test_y = pair_array[test_idx, 2]

    # Directed edges from drug -> neighbour for GAT attention
    edge_src = torch.tensor([t[0] for t in kg.triples], dtype=torch.long, device=device)
    edge_dst = torch.tensor([t[2] for t in kg.triples], dtype=torch.long, device=device)

    model = DDIPredictor(num_entities, emb_dim=emb_dim, gat_dim=gat_dim).to(device)
    model.load_transe_embeddings(transe)

    optimizer = torch.optim.Adam(model.parameters(), lr=0.005, weight_decay=1e-4)
    criterion = nn.BCEWithLogitsLoss()

    for epoch in range(1, 251):
        model.train()
        logits, _ = model(train_a, train_b, edge_src, edge_dst)
        loss = criterion(logits, train_y)

        optimizer.zero_grad()
        loss.backward()
        optimizer.step()

        if epoch % 50 == 0:
            print(f"  GAT+Classifier Epoch {epoch:3d}/250 | BCE Loss: {loss.item():.4f}")

    # ------------------------------------------------------------------
    # Evaluation on held-out test split
    # ------------------------------------------------------------------
    model.eval()
    with torch.no_grad():
        test_logits, _ = model(test_a, test_b, edge_src, edge_dst)
        test_probs = torch.sigmoid(test_logits).cpu().numpy()

    test_preds = (test_probs >= 0.5).astype(int)
    metrics = {
        "accuracy": float(accuracy_score(test_y, test_preds)),
        "precision": float(precision_score(test_y, test_preds, zero_division=0)),
        "recall": float(recall_score(test_y, test_preds, zero_division=0)),
        "f1": float(f1_score(test_y, test_preds, zero_division=0)),
        "roc_auc": float(roc_auc_score(test_y, test_probs)),
    }

    print("\nHeld-out Test Metrics:")
    print(f"  Accuracy : {metrics['accuracy']:.4f}")
    print(f"  Precision: {metrics['precision']:.4f}")
    print(f"  Recall   : {metrics['recall']:.4f}")
    print(f"  F1 Score : {metrics['f1']:.4f}")
    print(f"  ROC-AUC  : {metrics['roc_auc']:.4f}")

    # ------------------------------------------------------------------
    # Save checkpoint and knowledge graph to disk
    # ------------------------------------------------------------------
    torch.save(
        {
            "model_state_dict": model.state_dict(),
            "num_entities": num_entities,
            "emb_dim": emb_dim,
            "gat_dim": gat_dim,
            "metrics": metrics,
        },
        CHECKPOINT_PATH,
    )

    graph_payload = {
        "entities": kg.entities,
        "relations": kg.relations,
        "triples": kg.triples,
        "drug_ids": kg.drug_ids,
    }
    with open(GRAPH_PATH, "w", encoding="utf-8") as f:
        json.dump(graph_payload, f, indent=2)

    elapsed = time.time() - start_time
    print(f"\nSaved checkpoint to {CHECKPOINT_PATH}")
    print(f"Saved graph to {GRAPH_PATH}")
    print(f"Total training time: {elapsed:.2f}s")


if __name__ == "__main__":
    train()
