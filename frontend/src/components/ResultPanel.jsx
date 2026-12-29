import { useEffect, useState } from "react";
import { AlertCircle, GitMerge, RotateCcw } from "lucide-react";
import EvidenceGraph from "./EvidenceGraph";
import EvidenceList from "./EvidenceList";

function useAnimatedValue(target, duration = 550) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (typeof target !== "number") {
      setDisplay(0);
      return undefined;
    }
    let rafId;
    const start = performance.now();
    function tick(now) {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(target * eased);
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      }
    }
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [target, duration]);

  return display;
}

export default function ResultPanel({
  result,
  loading,
  error,
  theme = "light",
  onRetry,
  onLoadSample,
}) {
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [hoveredNodeId, setHoveredNodeId] = useState(null);
  const [activeTypeFilter, setActiveTypeFilter] = useState("all");

  useEffect(() => {
    setSelectedNodeId(null);
    setHoveredNodeId(null);
    setActiveTypeFilter("all");
  }, [result]);

  const targetPct = result ? Math.round(result.probability * 1000) / 10 : 0;
  const animatedPct = useAnimatedValue(targetPct, 600);

  if (loading) {
    return (
      <section
        aria-live="polite"
        className="rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-6 shadow-sm"
      >
        <div className="flex items-center justify-between mb-6">
          <div className="space-y-2">
            <div className="h-5 w-48 rounded skeleton-shimmer" />
            <div className="h-3.5 w-64 rounded skeleton-shimmer" />
          </div>
          <div className="h-7 w-32 rounded-full skeleton-shimmer" />
        </div>
        <div className="h-3 w-full rounded-full skeleton-shimmer mb-6" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 h-[360px] rounded-xl skeleton-shimmer" />
          <div className="lg:col-span-5 h-[360px] rounded-xl skeleton-shimmer" />
        </div>
        <p className="mt-4 text-xs font-medium text-[var(--text-muted)]">
          Computing GAT attention weights across knowledge graph neighbours...
        </p>
      </section>
    );
  }

  if (error) {
    return (
      <section
        role="alert"
        className="animate-panel-enter rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6"
      >
        <div className="flex items-start gap-3">
          <AlertCircle className="h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
          <div className="flex-1">
            <h3 className="text-sm font-semibold text-rose-900 dark:text-rose-200">
              Unable to compute interaction prediction
            </h3>
            <p className="mt-1 text-sm text-rose-700 dark:text-rose-300">{error}</p>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-200 hover:bg-rose-500/10 transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Retry request
              </button>
            )}
          </div>
        </div>
      </section>
    );
  }

  if (!result) {
    return (
      <section className="rounded-2xl border border-dashed border-[var(--border-color)] bg-[var(--bg-surface)]/70 px-6 py-10 text-center transition-colors duration-200">
        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
          <GitMerge className="h-5 w-5" />
        </div>
        <h3 className="mt-3 text-sm font-semibold text-[var(--text-primary)]">
          No compound pair evaluated yet
        </h3>
        <p className="mx-auto mt-1 max-w-md text-sm text-[var(--text-secondary)]">
          Choose two compounds above or click a quick-test pair to inspect the
          interaction probability and attention graph.
        </p>
        {onLoadSample && (
          <button
            type="button"
            onClick={onLoadSample}
            className="mt-4 inline-flex items-center rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent)] active:scale-[0.98] transition-all shadow-sm"
          >
            Run sample: Zorlexin + Nexacor
          </button>
        )}
      </section>
    );
  }

  const isLikely = result.probability >= 0.5 || result.verdict === "Interacting";

  return (
    <section
      key={`${result.drug_a}-${result.drug_b}-${result.probability}`}
      aria-live="polite"
      className="animate-panel-enter rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-6 shadow-sm space-y-6 transition-colors duration-200"
    >
      {/* Summary Header & Probability Gauge */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Interaction Assessment
            </p>
            <h2 className="mt-0.5 text-xl font-bold text-[var(--text-primary)]">
              {result.drug_a}{" "}
              <span className="font-normal text-[var(--text-muted)]">×</span>{" "}
              {result.drug_b}
            </h2>
          </div>

          <span
            className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold border ${
              isLikely
                ? "bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30"
                : "bg-teal-500/10 text-teal-700 dark:text-teal-300 border-teal-500/30"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                isLikely ? "bg-amber-500" : "bg-teal-500"
              }`}
            />
            {isLikely ? "Likely interaction" : "Unlikely"}
          </span>
        </div>

        <div className="rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-soft)] p-4">
          <div className="flex items-baseline justify-between mb-2">
            <span className="text-xs font-semibold text-[var(--text-secondary)]">
              Predicted Interaction Probability
            </span>
            <span className="font-mono text-xl font-bold text-[var(--text-primary)] tabular-nums">
              {animatedPct.toFixed(1)}%
            </span>
          </div>
          <div className="relative h-2.5 w-full rounded-full bg-[var(--border-color)] overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-700 ease-out ${
                isLikely ? "bg-amber-500" : "bg-teal-500"
              }`}
              style={{ width: `${Math.max(2, animatedPct)}%` }}
            />
            <div
              className="absolute top-0 bottom-0 left-1/2 w-0.5 bg-[var(--text-muted)] opacity-60"
              title="0.50 decision threshold"
            />
          </div>
          <div className="mt-1.5 flex justify-between font-mono text-[11px] text-[var(--text-muted)] tabular-nums">
            <span>0.00 (Unlikely)</span>
            <span>0.50 threshold</span>
            <span>1.00 (Likely)</span>
          </div>
        </div>
      </div>

      {/* Evidence Section */}
      <div className="space-y-3">
        <div>
          <h3 className="text-sm font-bold text-[var(--text-primary)]">Evidence</h3>
          <p className="text-xs text-[var(--text-secondary)]">
            Click or hover any node or row to inspect GAT attention weights.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7">
            <EvidenceGraph
              result={result}
              theme={theme}
              activeTypeFilter={activeTypeFilter}
              onTypeFilterChange={setActiveTypeFilter}
              selectedNodeId={selectedNodeId}
              hoveredNodeId={hoveredNodeId}
              onSelectNode={setSelectedNodeId}
              onHoverNode={setHoveredNodeId}
            />
          </div>
          <div className="lg:col-span-5">
            <EvidenceList
              evidence={result.evidence}
              activeTypeFilter={activeTypeFilter}
              selectedNodeId={selectedNodeId}
              hoveredNodeId={hoveredNodeId}
              onSelectNode={setSelectedNodeId}
              onHoverNode={setHoveredNodeId}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
