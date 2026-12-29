import { useEffect, useMemo, useRef, useState } from "react";
import ForceGraph2D from "react-force-graph-2d";
import { Maximize2, Pause, Play, X, ZoomIn, ZoomOut } from "lucide-react";

export const ENTITY_COLORS = {
  drug: "#0D131D",
  target: "#0C7489",
  enzyme: "#B45309",
  pathway: "#0F766E",
  side_effect: "#9F1239",
};

const FILTER_OPTIONS = [
  { key: "all", label: "All" },
  { key: "target", label: "Target" },
  { key: "enzyme", label: "Enzyme" },
  { key: "pathway", label: "Pathway" },
  { key: "side_effect", label: "Side Effect" },
];

export default function EvidenceGraph({
  result,
  theme = "light",
  activeTypeFilter = "all",
  onTypeFilterChange,
  selectedNodeId,
  hoveredNodeId,
  onSelectNode,
  onHoverNode,
}) {
  const containerRef = useRef(null);
  const fgRef = useRef(null);
  const [dimensions, setDimensions] = useState({ width: 520, height: 360 });
  const [particlesEnabled, setParticlesEnabled] = useState(true);

  const isDark = theme === "dark";
  const activeNodeId = hoveredNodeId || selectedNodeId;

  useEffect(() => {
    if (!containerRef.current) return undefined;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const width = Math.max(280, Math.floor(entry.contentRect.width));
        setDimensions({ width, height: 360 });
      }
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  const graphData = useMemo(() => {
    if (!result) return { nodes: [], links: [] };

    const nodeMap = new Map();

    nodeMap.set(`drug:${result.drug_a}`, {
      id: `drug:${result.drug_a}`,
      label: result.drug_a,
      type: "drug",
      fx: -78,
      fy: 0,
    });
    nodeMap.set(`drug:${result.drug_b}`, {
      id: `drug:${result.drug_b}`,
      label: result.drug_b,
      type: "drug",
      fx: 78,
      fy: 0,
    });

    const links = [];
    for (const item of result.evidence || []) {
      if (activeTypeFilter !== "all" && item.type !== activeTypeFilter) {
        continue;
      }
      const nbrKey = `${item.type}:${item.neighbor}`;
      if (!nodeMap.has(nbrKey)) {
        nodeMap.set(nbrKey, {
          id: nbrKey,
          label: item.neighbor,
          type: item.type,
        });
      }
      links.push({
        source: `drug:${item.drug}`,
        target: nbrKey,
        attention: item.attention,
        type: item.type,
        drug: item.drug,
        neighbor: item.neighbor,
      });
    }

    return {
      nodes: Array.from(nodeMap.values()),
      links,
    };
  }, [result, activeTypeFilter]);

  const connectedIds = useMemo(() => {
    const set = new Set();
    if (!activeNodeId) return set;
    set.add(activeNodeId);
    for (const link of graphData.links) {
      const src = typeof link.source === "object" ? link.source.id : link.source;
      const dst = typeof link.target === "object" ? link.target.id : link.target;
      if (src === activeNodeId) set.add(dst);
      if (dst === activeNodeId) set.add(src);
    }
    return set;
  }, [activeNodeId, graphData.links]);

  const selectedInspector = useMemo(() => {
    if (!selectedNodeId || !result) return null;
    const node = graphData.nodes.find((n) => n.id === selectedNodeId);
    if (!node) return null;
    const related = (result.evidence || []).filter((item) => {
      const nbrKey = `${item.type}:${item.neighbor}`;
      const drugKey = `drug:${item.drug}`;
      return nbrKey === selectedNodeId || drugKey === selectedNodeId;
    });
    return { node, related };
  }, [selectedNodeId, graphData.nodes, result]);

  useEffect(() => {
    if (fgRef.current) {
      fgRef.current.d3Force("charge")?.strength(-190);
      fgRef.current.d3Force("link")?.distance(88);
      const timer = setTimeout(() => {
        fgRef.current?.zoomToFit(320, 42);
      }, 220);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [graphData, theme]);

  function handleZoomIn() {
    if (!fgRef.current) return;
    const current = fgRef.current.zoom();
    fgRef.current.zoom(current * 1.25, 220);
  }

  function handleZoomOut() {
    if (!fgRef.current) return;
    const current = fgRef.current.zoom();
    fgRef.current.zoom(Math.max(0.4, current * 0.8), 220);
  }

  function handleResetView() {
    fgRef.current?.zoomToFit(300, 42);
  }

  return (
    <div className="flex flex-col rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] overflow-hidden transition-colors duration-200">
      {/* Header + Type Filters */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-soft)] px-4 py-2.5 bg-[var(--bg-subtle)]">
        <span className="text-xs font-semibold text-[var(--text-secondary)]">
          Interactive Attention Graph
        </span>

        <div className="flex flex-wrap items-center gap-1.5">
          {FILTER_OPTIONS.map((opt) => {
            const active = activeTypeFilter === opt.key;
            const dotColor = opt.key !== "all" ? ENTITY_COLORS[opt.key] : null;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => onTypeFilterChange?.(opt.key)}
                className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[11px] font-medium transition-all ${
                  active
                    ? "bg-[var(--accent)] text-white shadow-sm"
                    : "bg-[var(--bg-surface)] text-[var(--text-secondary)] border border-[var(--border-color)] hover:border-[var(--text-muted)]"
                }`}
              >
                {dotColor && (
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: dotColor }}
                  />
                )}
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Canvas */}
      <div
        ref={containerRef}
        className="relative w-full transition-colors duration-200"
        style={{ height: 360, backgroundColor: isDark ? "#090B0E" : "#FFFFFF" }}
      >
        {/* Floating Graph Controls */}
        <div className="absolute right-3 top-3 z-10 flex items-center gap-1 rounded-lg border border-[var(--border-color)] bg-[var(--bg-surface)]/90 p-1 backdrop-blur-sm shadow-sm">
          <button
            type="button"
            onClick={handleZoomIn}
            title="Zoom in"
            aria-label="Zoom in graph"
            className="rounded p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-colors"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleZoomOut}
            title="Zoom out"
            aria-label="Zoom out graph"
            className="rounded p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-colors"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleResetView}
            title="Fit graph to view"
            aria-label="Fit graph to view"
            className="rounded p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-colors"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
          <div className="h-4 w-px bg-[var(--border-color)] mx-0.5" />
          <button
            type="button"
            onClick={() => setParticlesEnabled((p) => !p)}
            title={particlesEnabled ? "Pause attention flow" : "Play attention flow"}
            aria-label={particlesEnabled ? "Pause attention flow" : "Play attention flow"}
            className="rounded p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-colors"
          >
            {particlesEnabled ? (
              <Pause className="h-3.5 w-3.5" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
          </button>
        </div>

        <ForceGraph2D
          key={theme}
          ref={fgRef}
          width={dimensions.width}
          height={dimensions.height}
          backgroundColor={isDark ? "#090B0E" : "#FFFFFF"}
          graphData={graphData}
          cooldownTicks={90}
          enableNodeDrag={true}
          onNodeClick={(node) => {
            onSelectNode?.(selectedNodeId === node.id ? null : node.id);
          }}
          onNodeHover={(node) => {
            onHoverNode?.(node ? node.id : null);
          }}
          onBackgroundClick={() => onSelectNode?.(null)}
          linkDirectionalParticles={(link) => {
            if (!particlesEnabled) return 0;
            return link.attention >= 0.25 ? 3 : 1;
          }}
          linkDirectionalParticleWidth={(link) => Math.max(2, link.attention * 6)}
          linkDirectionalParticleSpeed={(link) => 0.004 + link.attention * 0.014}
          linkDirectionalParticleColor={(link) =>
            ENTITY_COLORS[link.type] || "#0C7489"
          }
          linkColor={(link) => {
            const src = typeof link.source === "object" ? link.source.id : link.source;
            const dst = typeof link.target === "object" ? link.target.id : link.target;
            const isHighlighted =
              !activeNodeId || src === activeNodeId || dst === activeNodeId;
            if (!isHighlighted) {
              return isDark
                ? "rgba(155, 163, 176, 0.08)"
                : "rgba(100, 116, 139, 0.12)";
            }
            return isDark
              ? "rgba(155, 163, 176, 0.5)"
              : "rgba(71, 85, 105, 0.5)";
          }}
          linkWidth={(link) => {
            const src = typeof link.source === "object" ? link.source.id : link.source;
            const dst = typeof link.target === "object" ? link.target.id : link.target;
            const base = Math.max(1.2, link.attention * 11);
            if (activeNodeId && (src === activeNodeId || dst === activeNodeId)) {
              return base * 1.35;
            }
            return base;
          }}
          linkLabel={(link) =>
            `${link.drug} → ${link.neighbor} (Attention: ${link.attention.toFixed(4)})`
          }
          nodeLabel={(node) =>
            `${node.label} (${node.type.replace("_", " ")}) — click to inspect`
          }
          nodeCanvasObject={(node, ctx, globalScale) => {
            const isDrug = node.type === "drug";
            const isDimmed = activeNodeId && !connectedIds.has(node.id);
            const isActive = activeNodeId === node.id;

            const radius = isDrug ? 8.5 : isActive ? 7 : 5.5;
            const color =
              isDrug && isDark
                ? "#22A6B3"
                : ENTITY_COLORS[node.type] || "#64748B";

            ctx.save();
            ctx.globalAlpha = isDimmed ? 0.2 : 1;

            if (isActive) {
              ctx.beginPath();
              ctx.arc(node.x, node.y, radius + 4, 0, 2 * Math.PI, false);
              ctx.fillStyle = isDark
                ? "rgba(34, 166, 179, 0.22)"
                : "rgba(12, 116, 137, 0.18)";
              ctx.fill();
            }

            ctx.beginPath();
            ctx.arc(node.x, node.y, radius, 0, 2 * Math.PI, false);
            ctx.fillStyle = color;
            ctx.fill();

            if (isDrug || isActive) {
              ctx.lineWidth = 2 / globalScale;
              ctx.strokeStyle = isDark ? "#090B0E" : "#FFFFFF";
              ctx.stroke();
            }

            const fontSize =
              (isDrug ? 12 : 10) / Math.max(1, globalScale * 0.85);
            ctx.font = `${isDrug || isActive ? "600" : "500"} ${fontSize}px "Plus Jakarta Sans", sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "top";
            ctx.fillStyle = isDark ? "#E6EDF3" : "#0D131D";
            ctx.fillText(node.label, node.x, node.y + radius + 3);

            ctx.restore();
          }}
        />

        {/* Selected Node Inspector Pill */}
        {selectedInspector && (
          <div className="animate-dropdown-enter absolute bottom-3 left-3 right-3 sm:right-auto sm:max-w-xs z-10 rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)]/95 p-3 shadow-lg backdrop-blur-sm">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  {selectedInspector.node.type.replace("_", " ")}
                </span>
                <p className="text-sm font-bold text-[var(--text-primary)]">
                  {selectedInspector.node.label}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectNode?.(null)}
                aria-label="Close node inspector"
                className="rounded p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="mt-2 space-y-1">
              {selectedInspector.related.slice(0, 3).map((rel, i) => (
                <div
                  key={`${rel.drug}-${rel.neighbor}-${i}`}
                  className="flex items-center justify-between text-xs text-[var(--text-secondary)]"
                >
                  <span className="truncate">
                    {selectedInspector.node.type === "drug"
                      ? rel.neighbor
                      : `via ${rel.drug}`}
                  </span>
                  <span className="font-mono font-semibold tabular-nums ml-2 text-[var(--text-primary)]">
                    {rel.attention.toFixed(4)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
