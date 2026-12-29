import { useEffect, useState } from "react";
import { Activity, ArrowLeftRight, ArrowUpRight, Moon, Sun } from "lucide-react";
import { fetchDrugs, predictInteraction } from "./api/ddiApi";
import DrugCombobox from "./components/DrugCombobox";
import HowItWorksPage from "./components/HowItWorksPage";
import ResultPanel from "./components/ResultPanel";

const QUICK_PAIRS = [
  { a: "Zorlexin", b: "Nexacor" },
  { a: "Bravolin", b: "Cephazor" },
  { a: "Zorlexin", b: "Veltramide" },
];

function getInitialTheme() {
  if (typeof window === "undefined") return "light";
  const saved = localStorage.getItem("druglink-theme");
  if (saved === "dark" || saved === "light") return saved;
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

function applyTheme(nextTheme) {
  const root = document.documentElement;
  if (nextTheme === "dark") {
    root.classList.add("dark");
  } else {
    root.classList.remove("dark");
  }
  root.style.colorScheme = nextTheme;
  localStorage.setItem("druglink-theme", nextTheme);
}

export default function App() {
  const [theme, setTheme] = useState(getInitialTheme);
  const [activePage, setActivePage] = useState("checker");
  const [drugs, setDrugs] = useState([]);
  const [drugsLoading, setDrugsLoading] = useState(true);
  const [drugsError, setDrugsError] = useState("");

  const [drugA, setDrugA] = useState("");
  const [drugB, setDrugB] = useState("");
  const [swapping, setSwapping] = useState(false);

  const [result, setResult] = useState(null);
  const [predictLoading, setPredictLoading] = useState(false);
  const [predictError, setPredictError] = useState("");

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        setDrugsLoading(true);
        setDrugsError("");
        const list = await fetchDrugs();
        if (active) setDrugs(list);
      } catch (err) {
        if (active) setDrugsError(err.message || "Failed to load drugs.");
      } finally {
        if (active) setDrugsLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    applyTheme(next);
    setTheme(next);
  }

  async function runPrediction(a = drugA, b = drugB) {
    if (!a || !b || a === b) return;
    try {
      setPredictLoading(true);
      setPredictError("");
      const data = await predictInteraction(a, b);
      setResult(data);
    } catch (err) {
      setPredictError(err.message || "Prediction request failed.");
    } finally {
      setPredictLoading(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    runPrediction();
  }

  function handleSwap() {
    setSwapping(true);
    setDrugA(drugB);
    setDrugB(drugA);
    setTimeout(() => setSwapping(false), 240);
  }

  function handleSelectPair(a, b) {
    setDrugA(a);
    setDrugB(b);
    runPrediction(a, b);
  }

  const canCheck = Boolean(drugA && drugB && drugA !== drugB && !predictLoading);

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)] transition-colors duration-200">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 border-b border-[var(--border-color)] bg-[var(--bg-surface)]/95 backdrop-blur-md transition-colors duration-200">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 sm:px-6 h-14">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--accent)] text-white shadow-sm">
              <Activity className="h-4 w-4" />
            </span>
            <span className="text-sm sm:text-base font-bold tracking-tight text-[var(--text-primary)]">
              DrugLink: Drug Interaction Checker
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <nav
              aria-label="Primary navigation"
              className="flex items-center rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)] p-0.5"
            >
              <button
                type="button"
                onClick={() => {
                  setActivePage("checker");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-all ${
                  activePage === "checker"
                    ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                Checker
              </button>
              <button
                type="button"
                onClick={() => {
                  setActivePage("how-it-works");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-all ${
                  activePage === "how-it-works"
                    ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                How It Works
              </button>
            </nav>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
              title={`Switch to ${theme === "dark" ? "light" : "dark"} theme`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)] active:scale-95 transition-all"
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6 py-8 sm:py-12 space-y-8">
        {activePage === "how-it-works" ? (
          <HowItWorksPage
            onBackToChecker={() => {
              setActivePage("checker");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
          />
        ) : (
          <>
            {/* Editorial Hero + Checker Workbench */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          {/* Left: Hero Copy, Quick Pairs & Kinetic KG Motif */}
          <div className="lg:col-span-6 space-y-6">
            <div className="space-y-3 animate-fade-up">
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[var(--text-primary)] leading-[1.15]">
                Mechanism-aware drug interaction screening
              </h1>
              <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed max-w-xl">
                Score pairwise interaction risk with TransE knowledge graph
                embeddings and trace single-head attention across shared targets,
                enzymes, pathways, and side effects.
              </p>
            </div>

            {/* Quick-test compound pairs */}
            <div
              className="space-y-2 animate-fade-up"
              style={{ animationDelay: "80ms" }}
            >
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Quick-test pairs
              </span>
              <div className="flex flex-wrap gap-2">
                {QUICK_PAIRS.map((pair) => {
                  const isCurrent =
                    (drugA === pair.a && drugB === pair.b) ||
                    (drugA === pair.b && drugB === pair.a);
                  return (
                    <button
                      key={`${pair.a}-${pair.b}`}
                      type="button"
                      onClick={() => handleSelectPair(pair.a, pair.b)}
                      className={`group inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-all duration-150 active:scale-[0.98] ${
                        isCurrent
                          ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                          : "border-[var(--border-color)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
                      }`}
                    >
                      <span>
                        {pair.a} × {pair.b}
                      </span>
                      <ArrowUpRight className="h-3 w-3 opacity-60 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Restrained Kinetic KG Illustration */}
            <div
              className="hidden sm:block rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-4 animate-fade-up transition-colors duration-200"
              style={{ animationDelay: "150ms" }}
              aria-hidden="true"
            >
              <svg
                viewBox="0 0 420 92"
                className="w-full h-20 overflow-visible"
                fill="none"
              >
                <line
                  x1="54"
                  y1="46"
                  x2="165"
                  y2="20"
                  stroke="var(--accent)"
                  strokeOpacity="0.55"
                  strokeWidth="1.5"
                  strokeDasharray="4 4"
                  className="animate-dash-flow"
                />
                <line
                  x1="54"
                  y1="46"
                  x2="210"
                  y2="46"
                  stroke="#D97706"
                  strokeOpacity="0.6"
                  strokeWidth="2"
                  strokeDasharray="5 4"
                  className="animate-dash-flow"
                />
                <line
                  x1="54"
                  y1="46"
                  x2="165"
                  y2="74"
                  stroke="var(--text-muted)"
                  strokeOpacity="0.45"
                  strokeWidth="1.2"
                  strokeDasharray="4 4"
                  className="animate-dash-flow"
                />
                <line
                  x1="366"
                  y1="46"
                  x2="255"
                  y2="20"
                  stroke="#0F766E"
                  strokeOpacity="0.55"
                  strokeWidth="1.5"
                  strokeDasharray="4 4"
                  className="animate-dash-flow"
                />
                <line
                  x1="366"
                  y1="46"
                  x2="210"
                  y2="46"
                  stroke="#D97706"
                  strokeOpacity="0.6"
                  strokeWidth="2"
                  strokeDasharray="5 4"
                  className="animate-dash-flow"
                />
                <line
                  x1="366"
                  y1="46"
                  x2="255"
                  y2="74"
                  stroke="#BE123C"
                  strokeOpacity="0.45"
                  strokeWidth="1.2"
                  strokeDasharray="4 4"
                  className="animate-dash-flow"
                />

                <circle
                  cx="54"
                  cy="46"
                  r="15"
                  fill="var(--accent)"
                  fillOpacity="0.16"
                  className="animate-pulse-ring"
                />
                <circle cx="54" cy="46" r="8" fill="var(--accent)" />
                <text
                  x="54"
                  y="73"
                  textAnchor="middle"
                  fill="var(--text-secondary)"
                  className="text-[10px] font-mono"
                >
                  Drug A
                </text>

                <circle
                  cx="210"
                  cy="46"
                  r="11"
                  fill="#D97706"
                  fillOpacity="0.18"
                  className="animate-pulse-ring"
                />
                <circle cx="210" cy="46" r="6" fill="#D97706" />
                <text
                  x="210"
                  y="70"
                  textAnchor="middle"
                  fill="var(--text-muted)"
                  className="text-[9px] font-mono"
                >
                  Shared Enzyme
                </text>

                <circle cx="165" cy="20" r="4.5" fill="var(--accent)" />
                <circle cx="165" cy="74" r="4.5" fill="#0F766E" />
                <circle cx="255" cy="20" r="4.5" fill="#0F766E" />
                <circle cx="255" cy="74" r="4.5" fill="#BE123C" />

                <circle
                  cx="366"
                  cy="46"
                  r="15"
                  fill="var(--accent)"
                  fillOpacity="0.16"
                  className="animate-pulse-ring"
                />
                <circle cx="366" cy="46" r="8" fill="var(--accent)" />
                <text
                  x="366"
                  y="73"
                  textAnchor="middle"
                  fill="var(--text-secondary)"
                  className="text-[10px] font-mono"
                >
                  Drug B
                </text>
              </svg>
            </div>
          </div>

          {/* Right: Checker Card */}
          <div
            className="lg:col-span-6 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-surface)] p-6 sm:p-7 shadow-sm animate-fade-up transition-colors duration-200"
            style={{ animationDelay: "120ms" }}
          >
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-[var(--text-primary)]">
                  Pairwise Query
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Select two compounds from the synthetic registry
                </p>
              </div>
              <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
                {drugsLoading ? "..." : `${drugs.length} drugs`}
              </span>
            </div>

            {drugsError ? (
              <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-600 dark:text-rose-300">
                {drugsError}
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-3">
                  <DrugCombobox
                    id="drug-a"
                    label="Drug A"
                    drugs={drugs}
                    value={drugA}
                    disabledValue={drugB}
                    onChange={setDrugA}
                    placeholder={
                      drugsLoading ? "Loading drugs..." : "Search first compound..."
                    }
                  />

                  <div className="flex items-center gap-3">
                    <div className="h-px flex-1 bg-[var(--border-soft)]" />
                    <button
                      type="button"
                      onClick={handleSwap}
                      aria-label="Swap Drug A and Drug B"
                      title="Swap compounds"
                      className={`inline-flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-color)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)] active:scale-90 transition-all duration-200 ${
                        swapping ? "rotate-180" : ""
                      }`}
                    >
                      <ArrowLeftRight className="h-3.5 w-3.5" />
                    </button>
                    <div className="h-px flex-1 bg-[var(--border-soft)]" />
                  </div>

                  <DrugCombobox
                    id="drug-b"
                    label="Drug B"
                    drugs={drugs}
                    value={drugB}
                    disabledValue={drugA}
                    onChange={setDrugB}
                    placeholder={
                      drugsLoading ? "Loading drugs..." : "Search second compound..."
                    }
                  />
                </div>

                <button
                  type="submit"
                  disabled={!canCheck}
                  className="mt-2 w-full inline-flex items-center justify-center rounded-xl bg-[var(--accent)] hover:bg-[var(--accent-hover)] active:scale-[0.99] px-5 py-3 text-sm font-semibold text-white shadow-sm disabled:cursor-not-allowed disabled:bg-[var(--bg-subtle)] disabled:text-[var(--text-muted)] transition-all duration-150"
                >
                  {predictLoading ? "Running GAT Inference..." : "Check Interaction"}
                </button>
              </form>
            )}
          </div>
        </section>

        {/* Result Panel */}
        <ResultPanel
          result={result}
          loading={predictLoading}
          error={predictError}
          theme={theme}
          onRetry={() => runPrediction()}
          onLoadSample={() => handleSelectPair("Zorlexin", "Nexacor")}
        />
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-[var(--border-color)] bg-[var(--bg-surface)] transition-colors duration-200">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 sm:px-6 py-4 text-xs text-[var(--text-muted)]">
          <span>KGE + GAT framework</span>
          <span className="font-mono">Synthetic Biomedical KG</span>
        </div>
      </footer>
    </div>
  );
}
