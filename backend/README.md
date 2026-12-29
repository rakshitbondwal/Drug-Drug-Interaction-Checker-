# Synthetic DDI Predictor Backend

A lightweight prototype for Drug-Drug Interaction (DDI) prediction using **TransE** knowledge graph embeddings and a **Single-Head Graph Attention Network (GAT)** on synthetic biomedical data (CPU only).

## Files

- `data.py`: Generates a reproducible synthetic biomedical knowledge graph (~60 fictional drugs, 25 targets, 15 enzymes, 15 pathways, 25 side effects) and labelled drug pairs.
- `model.py`: Defines `TransE`, `SingleHeadGAT` (returning per-edge attention weights), `DDIClassifier`, and `DDIPredictor`.
- `train.py`: Trains TransE, then trains GAT + classifier on an 80/20 split, prints Accuracy, Precision, Recall, F1, and ROC-AUC, and saves `checkpoint.pt` and `graph.json`.
- `main.py`: FastAPI server with CORS enabled for `http://localhost:5173` exposing `GET /health`, `GET /drugs`, and `POST /predict`.

## Setup & Run

From the `backend` directory:

```powershell
# 1. Create and activate a virtual environment
python -m venv .venv
.venv\Scripts\Activate.ps1

# 2. Install dependencies (CPU-only PyTorch)
pip install -r requirements.txt --extra-index-url https://download.pytorch.org/whl/cpu

# 3. Train the model and generate checkpoint.pt + graph.json
python train.py

# 4. Start the FastAPI server
uvicorn main:app --reload --port 8000
```

## Endpoints

- `GET /health`: Health status and held-out test metrics.
- `GET /drugs`: List of synthetic drugs (`[{id, name}]`).
- `POST /predict`: Accepts `{ "drug_a": <id_or_name>, "drug_b": <id_or_name> }` and returns `{ drug_a, drug_b, probability, verdict, evidence }` with the top 4 attention-weighted neighbours for each drug.
