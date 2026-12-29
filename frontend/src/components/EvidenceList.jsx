import { ENTITY_COLORS } from "./EvidenceGraph";

const TYPE_LABELS = {
  target: "Target",
  enzyme: "Enzyme",
  pathway: "Pathway",
  side_effect: "Side effect",
};

export default function EvidenceList({
  evidence,
  activeTypeFilter = "all",
  selectedNodeId,
  hoveredNodeId,
  onSelectNode,
  onHoverNode,
}) {
  const sorted = [...(evidence || [])]
    .filter((item) => activeTypeFilter === "all" || item.type === activeTypeFilter)
    .sort((a, b) => b.attention - a.attention);

  const maxAttention = Math.max(0.01, ...sorted.map((item) => item.attention));
  const activeNodeId = hoveredNodeId || selectedNodeId;

  return (
    <div className="flex flex-col rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] overflow-hidden transition-colors duration-200">
      <div className="flex items-center justify-between border-b border-[var(--border-soft)] px-4 py-2.5 bg-[var(--bg-subtle)]">
        <span className="text-xs font-semibold text-[var(--text-secondary)]">
          Ranked GAT Attention Weights
        </span>
        <span className="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
          {sorted.length} {sorted.length === 1 ? "edge" : "edges"}
        </span>
      </div>

      {sorted.length === 0 ? (
        <div className="px-4 py-8 text-center text-xs text-[var(--text-muted)]">
          No neighbours match the selected type filter.
        </div>
      ) : (
        <ul className="divide-y divide-[var(--border-soft)]">
          {sorted.map((item, index) => {
            const barPct = Math.min(100, (item.attention / maxAttention) * 100);
            const color = ENTITY_COLORS[item.type] || "#64748B";
            const nodeId = `${item.type}:${item.neighbor}`;
            const isHighlighted =
              activeNodeId === nodeId || activeNodeId === `drug:${item.drug}`;

            return (
              <li
                key={`${item.drug}-${item.neighbor}-${index}`}
                onMouseEnter={() => onHoverNode?.(nodeId)}
                onMouseLeave={() => onHoverNode?.(null)}
                onClick={() =>
                  onSelectNode?.(selectedNodeId === nodeId ? null : nodeId)
                }
                className={`cursor-pointer px-4 py-2.5 transition-all duration-150 ${
                  isHighlighted
                    ? "bg-[var(--accent-soft)]"
                    : "hover:bg-[var(--bg-hover)]"
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full transition-transform duration-150"
                      style={{
                        backgroundColor: color,
                        transform: isHighlighted ? "scale(1.25)" : "scale(1)",
                      }}
                    />
                    <span className="truncate text-sm font-medium text-[var(--text-primary)]">
                      {item.neighbor}
                    </span>
                    <span className="shrink-0 rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
                      {TYPE_LABELS[item.type] || item.type}
                    </span>
                  </div>

                  <span className="shrink-0 font-mono text-xs font-semibold text-[var(--text-primary)] tabular-nums">
                    {item.attention.toFixed(4)}
                  </span>
                </div>

                <div className="flex items-center gap-2.5">
                  <span className="w-20 truncate text-[11px] font-medium text-[var(--text-muted)]">
                    via {item.drug}
                  </span>
                  <div className="h-1.5 flex-1 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${barPct}%`,
                        backgroundColor: color,
                      }}
                    />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
