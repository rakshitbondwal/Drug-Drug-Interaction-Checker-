import { useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  Cpu,
  Database,
  ExternalLink,
  Network,
} from "lucide-react";
import { ENTITY_COLORS } from "./EvidenceGraph";

const PIPELINE_STAGES = [
  {
    id: "kg",
    step: "01",
    title: "Biomedical Knowledge Graph",
    summary: "Structured (head, relation, tail) triples linking drugs to biological mechanisms.",
    icon: Database,
    formula: "(drug, relation, entity) ∈ {targets, metabolized_by, in_pathway, has_side_effect}",
    details: [
      "140 total entities: 60 drugs, 25 protein targets, 15 metabolizing enzymes, 15 biological pathways, and 25 side effects.",
      "587 directed triples connect each drug to its pharmacological neighbourhood so every compound has at least 4 evidence edges.",
      "1,770 unordered drug pairs (587 interacting, 1,183 non-interacting) where shared enzymes and pathways drive interaction likelihood.",
    ],
  },
  {
    id: "transe",
    step: "02",
    title: "TransE Embedding Pretraining",
    summary: "Translational embeddings place drugs with shared biological context nearby.",
    icon: Network,
    formula: "L = max(0, γ + ||h + r − t||₂ − ||h' + r − t'||₂)",
    details: [
      "Learns 64-dimensional L2-normalized embeddings for every entity and relation over 200 epochs with margin γ = 1.0.",
      "Corrupts either the head or tail entity to form negative triples and optimizes translational distance with Adam.",
      "Transfers pretrained entity vectors directly into the Graph Attention Network as initial node features.",
    ],
  },
  {
    id: "gat",
    step: "03",
    title: "Single-Head GAT & Pair Classifier",
    summary: "Attends over each drug's neighbours and outputs both risk score and attention evidence.",
    icon: Cpu,
    formula: "α_uv = softmax_v( LeakyReLU( aᵀ [W h_u || W h_v] ) )",
    details: [
      "Computes normalized attention weights α_uv over each drug's graph neighbours and aggregates neighbour context with a residual ELU update.",
      "Combines refined drug vectors symmetrically: [h_a + h_b, |h_a − h_b|, h_a ⊙ h_b] so (A, B) and (B, A) yield identical scores.",
      "Returns the top 4 attention-weighted neighbours per drug alongside the sigmoid interaction probability.",
    ],
  },
];

const METRICS = [
  { label: "Entities", value: "140" },
  { label: "KG Triples", value: "587" },
  { label: "Labelled Pairs", value: "1,770" },
  { label: "Embedding Dim", value: "64-d" },
  { label: "Held-out ROC-AUC", value: "0.7390" },
  { label: "Held-out Accuracy", value: "0.7316" },
];

const ENTITY_GUIDE = [
  {
    type: "target",
    name: "Target",
    desc: "Molecular receptors or proteins modulated by a compound (e.g., ADRB1-Syn, EGFR-Syn).",
  },
  {
    type: "enzyme",
    name: "Enzyme",
    desc: "Metabolizing enzymes such as CYP450 isoforms where competition drives pharmacokinetic DDIs.",
  },
  {
    type: "pathway",
    name: "Pathway",
    desc: "Signaling or metabolic cascades where overlapping activity amplifies pharmacodynamic risk.",
  },
  {
    type: "side_effect",
    name: "Side Effect",
    desc: "Known adverse clinical phenotypes associated with individual compounds.",
  },
];

const REFERENCES = [
  {
    id: 1,
    authors: "Bordes, A., Usunier, N., Garcia-Duran, A., Weston, J., & Yakhnenko, O.",
    year: "2013",
    title: "Translating Embeddings for Modeling Multi-relational Data (TransE)",
    venue: "Advances in Neural Information Processing Systems (NeurIPS 26)",
    url: "https://proceedings.neurips.cc/paper/2013/hash/1cecc7a77928ca8133fa24680a88d2f9-Abstract.html",
  },
  {
    id: 2,
    authors: "Veličković, P., Cucurull, G., Casanova, A., Romero, A., Liò, P., & Bengio, Y.",
    year: "2018",
    title: "Graph Attention Networks (GAT)",
    venue: "International Conference on Learning Representations (ICLR)",
    url: "https://arxiv.org/abs/1710.10903",
  },
  {
    id: 3,
    authors: "Lin, X., Quan, Z., Wang, Z.-J., Ma, T., & Zeng, X.",
    year: "2020",
    title: "KGNN: Knowledge Graph Neural Network for Drug-Drug Interaction Prediction",
    venue: "Proceedings of the Twenty-Ninth International Joint Conference on Artificial Intelligence (IJCAI)",
    url: "https://www.ijcai.org/proceedings/2020/0380.pdf",
  },
  {
    id: 4,
    authors: "Yu, Y., Huang, K., Zhang, C., Glass, L. M., Sun, J., & Xiao, C.",
    year: "2021",
    title: "SumGNN: Multi-typed Drug Interaction Prediction via Efficient Knowledge Graph Summarization",
    venue: "Bioinformatics, 37(18), 2988–2995",
    url: "https://academic.oup.com/bioinformatics/article/37/18/2988/6178283",
  },
];

export default function HowItWorksPage({ onBackToChecker }) {
  const [activeStageId, setActiveStageId] = useState("kg");
  const activeStage =
    PIPELINE_STAGES.find((s) => s.id === activeStageId) || PIPELINE_STAGES[0];
  const ActiveIcon = activeStage.icon;

  return (
    <div className="space-y-10 animate-panel-enter">
      {/* Header */}
      <section className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-color)] pb-6">
        <div className="max-w-2xl space-y-2">
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
            Methodology &amp; Literature
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[var(--text-primary)]">
            How DrugLink Works
          </h1>
          <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
            DrugLink combines translational knowledge graph embeddings (TransE)
            with a single-head Graph Attention Network (GAT) to predict pairwise
            interaction risk and surface interpretable biological evidence.
          </p>
        </div>

        <button
          type="button"
          onClick={onBackToChecker}
          className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)] active:scale-[0.98] transition-all shadow-sm"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Checker
        </button>
      </section>

      {/* Interactive 3-Stage Architecture */}
      <section className="space-y-4">
        <div>
          <h2 className="text-base font-bold text-[var(--text-primary)]">
            Model Pipeline
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Select a stage to inspect its architecture, objective function, and role.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Stage selector */}
          <div className="lg:col-span-5 space-y-2.5">
            {PIPELINE_STAGES.map((stage) => {
              const Icon = stage.icon;
              const isSelected = stage.id === activeStageId;
              return (
                <button
                  key={stage.id}
                  type="button"
                  onClick={() => setActiveStageId(stage.id)}
                  className={`w-full text-left rounded-xl border p-4 transition-all duration-150 ${
                    isSelected
                      ? "border-[var(--accent)] bg-[var(--accent-soft)] shadow-sm"
                      : "border-[var(--border-color)] bg-[var(--bg-surface)] hover:border-[var(--text-muted)]"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                        isSelected
                          ? "bg-[var(--accent)] text-white"
                          : "bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] font-semibold text-[var(--text-muted)]">
                          {stage.step}
                        </span>
                        <h3 className="text-sm font-bold text-[var(--text-primary)]">
                          {stage.title}
                        </h3>
                      </div>
                      <p className="mt-1 text-xs text-[var(--text-secondary)] leading-relaxed">
                        {stage.summary}
                      </p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Stage detail panel */}
          <div
            key={activeStage.id}
            className="lg:col-span-7 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-6 shadow-sm animate-dropdown-enter flex flex-col justify-between space-y-5"
          >
            <div className="space-y-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
                  <ActiveIcon className="h-4 w-4" />
                </span>
                <div>
                  <span className="font-mono text-[11px] font-semibold text-[var(--text-muted)]">
                    STAGE {activeStage.step}
                  </span>
                  <h3 className="text-lg font-bold text-[var(--text-primary)]">
                    {activeStage.title}
                  </h3>
                </div>
              </div>

              <div className="rounded-xl border border-[var(--border-soft)] bg-[var(--bg-subtle)] px-4 py-3 font-mono text-xs text-[var(--text-primary)] overflow-x-auto">
                {activeStage.formula}
              </div>

              <ul className="space-y-2.5">
                {activeStage.details.map((point, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-2.5 text-sm text-[var(--text-secondary)] leading-relaxed"
                  >
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent)]" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Benchmark & Dataset Strip */}
      <section className="space-y-3">
        <h2 className="text-base font-bold text-[var(--text-primary)]">
          Graph &amp; Evaluation Summary
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {METRICS.map((m) => (
            <div
              key={m.label}
              className="rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] px-4 py-3.5"
            >
              <span className="block text-[11px] font-medium text-[var(--text-muted)]">
                {m.label}
              </span>
              <span className="mt-1 block font-mono text-lg font-bold text-[var(--text-primary)] tabular-nums">
                {m.value}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Evidence Color & Attention Guide */}
      <section className="space-y-3">
        <div>
          <h2 className="text-base font-bold text-[var(--text-primary)]">
            Reading the Attention Evidence
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Edge thickness and flowing particles scale with GAT attention weight α_uv.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {ENTITY_GUIDE.map((item) => (
            <div
              key={item.type}
              className="flex items-start gap-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-4"
            >
              <span
                className="mt-1.5 h-3 w-3 shrink-0 rounded-full"
                style={{ backgroundColor: ENTITY_COLORS[item.type] }}
              />
              <div>
                <h3 className="text-sm font-bold text-[var(--text-primary)]">
                  {item.name}
                </h3>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)] leading-relaxed">
                  {item.desc}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Academic References */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-[var(--accent)]" />
          <h2 className="text-base font-bold text-[var(--text-primary)]">
            References
          </h2>
        </div>

        <ol className="divide-y divide-[var(--border-soft)] rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] overflow-hidden">
          {REFERENCES.map((ref) => (
            <li
              key={ref.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 hover:bg-[var(--bg-hover)] transition-colors"
            >
              <div className="space-y-1">
                <div className="flex items-baseline gap-2">
                  <span className="font-mono text-xs font-semibold text-[var(--accent)] tabular-nums">
                    [{ref.id}]
                  </span>
                  <span className="text-sm font-semibold text-[var(--text-primary)]">
                    {ref.title}
                  </span>
                </div>
                <p className="text-xs text-[var(--text-secondary)] pl-7">
                  {ref.authors} ({ref.year}).{" "}
                  <span className="italic text-[var(--text-muted)]">
                    {ref.venue}
                  </span>
                  .
                </p>
              </div>

              <a
                href={ref.url}
                target="_blank"
                rel="noopener noreferrer"
                className="ml-7 sm:ml-0 shrink-0 inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors"
              >
                <span>Paper</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
