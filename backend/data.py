"""Synthetic biomedical knowledge graph and DDI pair generator.

Generates a reproducible knowledge graph with fictional drugs, targets, enzymes,
pathways, and side effects, plus labelled drug-drug interaction (DDI) pairs
where shared enzymes and pathways increase interaction likelihood.
"""

from dataclasses import dataclass
import random
from typing import Dict, List, Tuple


SEED = 42

RELATIONS = [
    "targets",
    "metabolized_by",
    "in_pathway",
    "has_side_effect",
]
RELATION_TO_ID: Dict[str, int] = {rel: idx for idx, rel in enumerate(RELATIONS)}

# Fictional drug names (~60)
DRUG_NAMES = [
    "Zorlexin", "Veltramide", "Nexacor", "Bravolin", "Cephazor", "Doxilune",
    "Elvatrex", "Fibronex", "Glycovir", "Haltrazine", "Isoril", "Juvamine",
    "Kinetrol", "Luvastatin", "Mirexan", "Norvalin", "Oxyfenac", "Praxilone",
    "Quinovar", "Respirin", "Solvex", "Thrombine", "Urostat", "Vascurol",
    "Wexapin", "Xanopril", "Yotrazine", "Zymocor", "Alprolix", "Bexaril",
    "Cardiozen", "Dermaplex", "Endovax", "Fluvirin", "Gastronil", "Hepatrix",
    "Immunexis", "Jectacor", "Kardiol", "Lipovast", "Myorelax", "Neurofen",
    "Optizole", "Pulmovir", "Renalix", "Serotex", "Tachyban", "Uricon",
    "Venomab", "Warfarinex", "Xylocore", "Zantrel", "Amlocor", "Bimatrix",
    "Clopidex", "Diurilux", "Erythrom", "Furozine", "Glipizor", "Hydralex",
]


@dataclass
class KnowledgeGraphData:
    """Container for the synthetic biomedical knowledge graph and DDI pairs."""

    entities: List[Dict[str, object]]          # [{id, name, type}]
    entity_to_id: Dict[str, int]
    relations: List[str]
    relation_to_id: Dict[str, int]
    triples: List[Tuple[int, int, int]]        # (head_id, rel_id, tail_id)
    drug_ids: List[int]
    pairs: List[Tuple[int, int, int]]          # (drug_a_id, drug_b_id, label)


def _generate_entity_names(prefix_list: List[str], count: int) -> List[str]:
    """Return `count` unique fictional biomedical entity names."""
    names: List[str] = []
    idx = 0
    while len(names) < count:
        base = prefix_list[idx % len(prefix_list)]
        suffix = (idx // len(prefix_list)) + 1
        names.append(f"{base}-{suffix}" if idx >= len(prefix_list) else base)
        idx += 1
    return names


def generate_synthetic_kg(seed: int = SEED) -> KnowledgeGraphData:
    """Generate the synthetic biomedical KG and labelled DDI pairs."""
    rng = random.Random(seed)

    target_names = _generate_entity_names(
        [
            "ADRB1-Syn", "ACE2-Syn", "EGFR-Syn", "VEGFR2-Syn", "PPARG-Syn",
            "HTR2A-Syn", "DRD2-Syn", "GABRA1-Syn", "COX2-Syn", "HMGCR-Syn",
            "SLC6A4-Syn", "BCR-ABL-Syn", "JAK2-Syn", "BTK-Syn", "PARP1-Syn",
            "F10-Syn", "P2RY12-Syn", "SCN5A-Syn", "KCNH2-Syn", "CACNA1C-Syn",
            "MTOR-Syn", "PIK3CA-Syn", "BRAF-Syn", "ALK-Syn", "HDAC1-Syn",
        ],
        25,
    )
    enzyme_names = _generate_entity_names(
        [
            "CYP3A4-Syn", "CYP2D6-Syn", "CYP2C9-Syn", "CYP2C19-Syn", "CYP1A2-Syn",
            "CYP2E1-Syn", "CYP2B6-Syn", "UGT1A1-Syn", "UGT2B7-Syn", "NAT2-Syn",
            "TPMT-Syn", "DPYD-Syn", "SULT1A1-Syn", "CES1-Syn", "MAO-A-Syn",
        ],
        15,
    )
    pathway_names = _generate_entity_names(
        [
            "MAPK-Cascade", "PI3K-AKT-Signaling", "Arachidonic-Metabolism",
            "Coagulation-Cascade", "Renin-Angiotensin", "Serotonergic-Synapse",
            "Dopaminergic-Synapse", "Calcium-Signaling", "Xenobiotic-Clearance",
            "Lipid-Homeostasis", "Insulin-Signaling", "NF-kB-Inflammation",
            "Apoptosis-Pathway", "Ion-Channel-Regulation", "Folate-One-Carbon",
        ],
        15,
    )
    side_effect_names = _generate_entity_names(
        [
            "Nausea", "Headache", "Dizziness", "QT-Prolongation", "Hypotension",
            "Hepatotoxicity", "Nephrotoxicity", "Bradycardia", "Tachycardia",
            "Thrombocytopenia", "Rash", "Insomnia", "Somnolence", "Hyperkalemia",
            "Hypoglycemia", "GI-Bleeding", "Myalgia", "Edema", "Bronchospasm",
            "Hyponatremia", "Neutropenia", "Blurred-Vision", "Tremor",
            "Constipation", "Tinnitus",
        ],
        25,
    )

    entities: List[Dict[str, object]] = []
    entity_to_id: Dict[str, int] = {}

    def add_entities(names: List[str], ent_type: str) -> List[int]:
        ids: List[int] = []
        for name in names:
            eid = len(entities)
            entities.append({"id": eid, "name": name, "type": ent_type})
            entity_to_id[name] = eid
            ids.append(eid)
        return ids

    drug_ids = add_entities(DRUG_NAMES, "drug")
    target_ids = add_entities(target_names, "target")
    enzyme_ids = add_entities(enzyme_names, "enzyme")
    pathway_ids = add_entities(pathway_names, "pathway")
    side_effect_ids = add_entities(side_effect_names, "side_effect")

    triples: List[Tuple[int, int, int]] = []
    drug_enzymes: Dict[int, set] = {}
    drug_pathways: Dict[int, set] = {}
    drug_targets: Dict[int, set] = {}
    drug_side_effects: Dict[int, set] = {}

    for did in drug_ids:
        # Ensure at least 1-3 per relation so every drug has >= 4 total neighbours
        t_sample = rng.sample(target_ids, k=rng.randint(2, 4))
        e_sample = rng.sample(enzyme_ids, k=rng.randint(1, 3))
        p_sample = rng.sample(pathway_ids, k=rng.randint(1, 3))
        s_sample = rng.sample(side_effect_ids, k=rng.randint(2, 4))

        drug_targets[did] = set(t_sample)
        drug_enzymes[did] = set(e_sample)
        drug_pathways[did] = set(p_sample)
        drug_side_effects[did] = set(s_sample)

        for tid in t_sample:
            triples.append((did, RELATION_TO_ID["targets"], tid))
        for eid in e_sample:
            triples.append((did, RELATION_TO_ID["metabolized_by"], eid))
        for pid in p_sample:
            triples.append((did, RELATION_TO_ID["in_pathway"], pid))
        for sid in s_sample:
            triples.append((did, RELATION_TO_ID["has_side_effect"], sid))

    # Generate all unordered drug pairs and label based on shared biology + noise
    pairs: List[Tuple[int, int, int]] = []
    for i in range(len(drug_ids)):
        for j in range(i + 1, len(drug_ids)):
            da = drug_ids[i]
            db = drug_ids[j]

            shared_e = len(drug_enzymes[da] & drug_enzymes[db])
            shared_p = len(drug_pathways[da] & drug_pathways[db])
            shared_t = len(drug_targets[da] & drug_targets[db])
            shared_s = len(drug_side_effects[da] & drug_side_effects[db])

            # Base score: enzymes and pathways are primary drivers of interaction
            score = (
                1.6 * shared_e
                + 1.3 * shared_p
                + 0.4 * shared_t
                + 0.15 * shared_s
                + rng.gauss(0.0, 0.45)
            )
            # Label as interacting if score crosses threshold, with small flip noise
            label = 1 if score >= 1.25 else 0
            if rng.random() < 0.04:
                label = 1 - label

            pairs.append((da, db, label))

    return KnowledgeGraphData(
        entities=entities,
        entity_to_id=entity_to_id,
        relations=list(RELATIONS),
        relation_to_id=dict(RELATION_TO_ID),
        triples=triples,
        drug_ids=drug_ids,
        pairs=pairs,
    )


if __name__ == "__main__":
    kg = generate_synthetic_kg()
    pos = sum(1 for _, _, lbl in kg.pairs if lbl == 1)
    print(
        f"Entities: {len(kg.entities)}, Drugs: {len(kg.drug_ids)}, "
        f"Triples: {len(kg.triples)}, Pairs: {len(kg.pairs)} (positive: {pos})"
    )
