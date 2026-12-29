"""PyTorch models for TransE knowledge graph embedding, single-head GAT, and DDI prediction."""

from typing import Tuple
import torch
import torch.nn as nn
import torch.nn.functional as F


class TransE(nn.Module):
    """TransE knowledge graph embedding model (head + relation ~ tail)."""

    def __init__(self, num_entities: int, num_relations: int, emb_dim: int = 64):
        super().__init__()
        self.entity_emb = nn.Embedding(num_entities, emb_dim)
        self.relation_emb = nn.Embedding(num_relations, emb_dim)

        nn.init.xavier_uniform_(self.entity_emb.weight)
        nn.init.xavier_uniform_(self.relation_emb.weight)
        with torch.no_grad():
            self.entity_emb.weight.data = F.normalize(self.entity_emb.weight.data, p=2, dim=-1)
            self.relation_emb.weight.data = F.normalize(self.relation_emb.weight.data, p=2, dim=-1)

    def distance(self, heads: torch.Tensor, rels: torch.Tensor, tails: torch.Tensor) -> torch.Tensor:
        """Compute L2 distance ||h + r - t||_2 for a batch of triples."""
        h = F.normalize(self.entity_emb(heads), p=2, dim=-1)
        r = self.relation_emb(rels)
        t = F.normalize(self.entity_emb(tails), p=2, dim=-1)
        return torch.norm(h + r - t, p=2, dim=-1)

    def margin_loss(
        self,
        pos_triples: torch.Tensor,
        neg_triples: torch.Tensor,
        margin: float = 1.0,
    ) -> torch.Tensor:
        """Compute margin ranking loss between positive and corrupted negative triples."""
        pos_dist = self.distance(pos_triples[:, 0], pos_triples[:, 1], pos_triples[:, 2])
        neg_dist = self.distance(neg_triples[:, 0], neg_triples[:, 1], neg_triples[:, 2])
        return torch.clamp(margin + pos_dist - neg_dist, min=0.0).mean()


class SingleHeadGAT(nn.Module):
    """Single-head Graph Attention layer that refines node embeddings and returns attention weights."""

    def __init__(self, in_dim: int, out_dim: int, negative_slope: float = 0.2):
        super().__init__()
        self.proj = nn.Linear(in_dim, out_dim, bias=False)
        self.attn = nn.Linear(2 * out_dim, 1, bias=False)
        self.leaky_relu = nn.LeakyReLU(negative_slope)

        nn.init.xavier_uniform_(self.proj.weight)
        nn.init.xavier_uniform_(self.attn.weight)

    def forward(
        self,
        x: torch.Tensor,
        edge_src: torch.Tensor,
        edge_dst: torch.Tensor,
    ) -> Tuple[torch.Tensor, torch.Tensor]:
        """Refine node features by attending over graph neighbours.

        Args:
            x: Node feature matrix of shape [num_nodes, in_dim].
            edge_src: Source node indices (drugs) of shape [num_edges].
            edge_dst: Destination node indices (neighbours) of shape [num_edges].

        Returns:
            refined: Updated node embeddings of shape [num_nodes, out_dim].
            alpha: Normalized attention weights per edge of shape [num_edges].
        """
        z = self.proj(x)  # [N, out_dim]
        z_src = z[edge_src]  # [E, out_dim]
        z_dst = z[edge_dst]  # [E, out_dim]

        e = self.leaky_relu(self.attn(torch.cat([z_src, z_dst], dim=-1))).squeeze(-1)  # [E]

        # Numerically stable softmax grouped by edge_src
        num_nodes = x.size(0)
        max_e = torch.full((num_nodes,), -1e9, device=x.device, dtype=x.dtype)
        max_e.scatter_reduce_(0, edge_src, e, reduce="amax", include_self=True)
        exp_e = torch.exp(e - max_e[edge_src])

        denom = torch.zeros(num_nodes, device=x.device, dtype=x.dtype)
        denom.index_add_(0, edge_src, exp_e)
        alpha = exp_e / (denom[edge_src] + 1e-12)  # [E]

        agg = torch.zeros_like(z)
        agg.index_add_(0, edge_src, alpha.unsqueeze(-1) * z_dst)

        # Residual connection preserves each node's own TransE identity
        refined = F.elu(z + agg)
        return refined, alpha


class DDIClassifier(nn.Module):
    """Symmetric pair classifier over refined drug embeddings."""

    def __init__(self, emb_dim: int, hidden_dim: int = 64, dropout: float = 0.2):
        super().__init__()
        self.net = nn.Sequential(
            nn.Linear(3 * emb_dim, hidden_dim),
            nn.ReLU(),
            nn.Dropout(dropout),
            nn.Linear(hidden_dim, 1),
        )

    def forward(self, h_a: torch.Tensor, h_b: torch.Tensor) -> torch.Tensor:
        """Return raw interaction logits for pairs (h_a, h_b)."""
        # Symmetric interaction features so (a, b) == (b, a)
        pair_feat = torch.cat([h_a + h_b, torch.abs(h_a - h_b), h_a * h_b], dim=-1)
        return self.net(pair_feat).squeeze(-1)


class DDIPredictor(nn.Module):
    """Combined GAT + DDI Classifier model operating on initial node embeddings."""

    def __init__(self, num_entities: int, emb_dim: int = 64, gat_dim: int = 64):
        super().__init__()
        self.node_emb = nn.Embedding(num_entities, emb_dim)
        self.gat = SingleHeadGAT(emb_dim, gat_dim)
        self.classifier = DDIClassifier(gat_dim)

    def load_transe_embeddings(self, transe: TransE) -> None:
        """Initialize node embeddings from a trained TransE model."""
        with torch.no_grad():
            normed = F.normalize(transe.entity_emb.weight.data, p=2, dim=-1)
            self.node_emb.weight.data.copy_(normed)

    def encode_graph(
        self, edge_src: torch.Tensor, edge_dst: torch.Tensor
    ) -> Tuple[torch.Tensor, torch.Tensor]:
        """Run GAT over the full graph and return refined embeddings and edge attention weights."""
        return self.gat(self.node_emb.weight, edge_src, edge_dst)

    def forward(
        self,
        drug_a: torch.Tensor,
        drug_b: torch.Tensor,
        edge_src: torch.Tensor,
        edge_dst: torch.Tensor,
    ) -> Tuple[torch.Tensor, torch.Tensor]:
        """Predict interaction logits for drug pairs and return edge attention weights."""
        refined, alpha = self.encode_graph(edge_src, edge_dst)
        logits = self.classifier(refined[drug_a], refined[drug_b])
        return logits, alpha
