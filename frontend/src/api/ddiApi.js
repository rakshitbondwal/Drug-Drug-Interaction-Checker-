/**
 * DrugLink API client with mock-first mode.
 * Set USE_MOCK_API = false to connect directly to the FastAPI backend.
 */

export const API_BASE_URL = "http://localhost:8000";
export const USE_MOCK_API = true;

const MOCK_DRUGS = [
  { id: 0, name: "Zorlexin" },
  { id: 1, name: "Veltramide" },
  { id: 2, name: "Nexacor" },
  { id: 3, name: "Bravolin" },
  { id: 4, name: "Cephazor" },
  { id: 5, name: "Doxilune" },
  { id: 6, name: "Elvatrex" },
  { id: 7, name: "Fibronex" },
  { id: 8, name: "Glycovir" },
  { id: 9, name: "Haltrazine" },
  { id: 10, name: "Isoril" },
  { id: 11, name: "Juvamine" },
  { id: 12, name: "Kinetrol" },
  { id: 13, name: "Luvastatin" },
  { id: 14, name: "Mirexan" },
  { id: 15, name: "Norvalin" },
  { id: 16, name: "Oxyfenac" },
  { id: 17, name: "Praxilone" },
  { id: 18, name: "Quinovar" },
  { id: 19, name: "Respirin" },
  { id: 20, name: "Solvex" },
  { id: 21, name: "Thrombine" },
  { id: 22, name: "Urostat" },
  { id: 23, name: "Vascurol" },
  { id: 24, name: "Wexapin" },
  { id: 25, name: "Xanopril" },
];

const MOCK_NEIGHBOR_POOLS = {
  target: ["ADRB1-Syn", "ACE2-Syn", "EGFR-Syn", "KCNH2-Syn", "ALK-Syn", "JAK2-Syn"],
  enzyme: ["CYP3A4-Syn", "CYP2D6-Syn", "CYP2C19-Syn", "CYP2C9-Syn", "UGT1A1-Syn"],
  pathway: [
    "NF-kB-Inflammation",
    "Coagulation-Cascade",
    "MAPK-Cascade",
    "PI3K-AKT-Signaling",
    "Xenobiotic-Clearance",
  ],
  side_effect: ["QT-Prolongation", "Hepatotoxicity", "Nausea", "Hypotension", "Dizziness"],
};

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function buildMockNeighbors(drugName) {
  const seed = hashString(drugName);
  const items = [
    {
      drug: drugName,
      neighbor: MOCK_NEIGHBOR_POOLS.pathway[seed % MOCK_NEIGHBOR_POOLS.pathway.length],
      type: "pathway",
      attention: 0.44 + ((seed % 11) * 0.01),
    },
    {
      drug: drugName,
      neighbor: MOCK_NEIGHBOR_POOLS.enzyme[(seed >> 2) % MOCK_NEIGHBOR_POOLS.enzyme.length],
      type: "enzyme",
      attention: 0.27 + (((seed >> 3) % 9) * 0.01),
    },
    {
      drug: drugName,
      neighbor: MOCK_NEIGHBOR_POOLS.target[(seed >> 4) % MOCK_NEIGHBOR_POOLS.target.length],
      type: "target",
      attention: 0.12 + (((seed >> 5) % 6) * 0.01),
    },
    {
      drug: drugName,
      neighbor: MOCK_NEIGHBOR_POOLS.side_effect[(seed >> 6) % MOCK_NEIGHBOR_POOLS.side_effect.length],
      type: "side_effect",
      attention: 0.06 + (((seed >> 7) % 4) * 0.01),
    },
  ];
  return items.map((item) => ({
    ...item,
    attention: Number(item.attention.toFixed(4)),
  }));
}

export async function fetchDrugs() {
  if (USE_MOCK_API) {
    await new Promise((resolve) => setTimeout(resolve, 180));
    return MOCK_DRUGS;
  }

  const response = await fetch(`${API_BASE_URL}/drugs`);
  if (!response.ok) {
    throw new Error(`Failed to load drug list (${response.status})`);
  }
  return response.json();
}

export async function predictInteraction(drugA, drugB) {
  if (USE_MOCK_API) {
    await new Promise((resolve) => setTimeout(resolve, 420));

    const nameA = typeof drugA === "string" ? drugA : MOCK_DRUGS.find((d) => d.id === drugA)?.name || String(drugA);
    const nameB = typeof drugB === "string" ? drugB : MOCK_DRUGS.find((d) => d.id === drugB)?.name || String(drugB);

    const evA = buildMockNeighbors(nameA);
    const evB = buildMockNeighbors(nameB);

    const setA = new Set(evA.map((e) => e.neighbor));
    const sharedCount = evB.filter((e) => setA.has(e.neighbor)).length;

    const pairSeed = hashString([nameA, nameB].sort().join("::"));
    let probability;
    if (sharedCount > 0) {
      probability = Math.min(0.95, 0.68 + sharedCount * 0.11 + (pairSeed % 9) * 0.01);
    } else {
      probability = (pairSeed % 100) < 35
        ? 0.62 + (pairSeed % 26) * 0.01
        : 0.07 + (pairSeed % 28) * 0.01;
    }

    probability = Number(probability.toFixed(4));
    const verdict = probability >= 0.5 ? "Interacting" : "Non-interacting";

    return {
      drug_a: nameA,
      drug_b: nameB,
      probability,
      verdict,
      evidence: [...evA, ...evB],
    };
  }

  const response = await fetch(`${API_BASE_URL}/predict`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ drug_a: drugA, drug_b: drugB }),
  });

  if (!response.ok) {
    let detail = `Prediction failed (${response.status})`;
    try {
      const errBody = await response.json();
      if (errBody.detail) detail = errBody.detail;
    } catch {
      // ignore non-JSON error body
    }
    throw new Error(detail);
  }

  return response.json();
}
