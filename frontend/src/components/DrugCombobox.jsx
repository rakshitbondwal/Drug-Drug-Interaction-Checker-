import { useEffect, useRef, useState } from "react";
import { ChevronDown, Search, X } from "lucide-react";

export default function DrugCombobox({
  id,
  label,
  drugs,
  value,
  disabledValue,
  onChange,
  placeholder = "Search drug...",
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef(null);
  const inputRef = useRef(null);

  const selectedDrug = drugs.find((d) => d.name === value || d.id === value) || null;

  const filtered = drugs.filter((drug) =>
    drug.name.toLowerCase().includes(query.trim().toLowerCase())
  );

  useEffect(() => {
    function handleOutsideClick(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
        setQuery("");
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, isOpen]);

  function selectDrug(drug) {
    if (drug.name === disabledValue) return;
    onChange(drug.name);
    setQuery("");
    setIsOpen(false);
  }

  function handleKeyDown(e) {
    if (!isOpen && (e.key === "ArrowDown" || e.key === "Enter")) {
      e.preventDefault();
      setIsOpen(true);
      return;
    }
    if (!isOpen) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => Math.min(prev + 1, filtered.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => Math.max(prev - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const target = filtered[activeIndex];
      if (target && target.name !== disabledValue) {
        selectDrug(target);
      }
    } else if (e.key === "Escape") {
      setIsOpen(false);
      setQuery("");
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <label
        htmlFor={id}
        className="block text-xs font-semibold tracking-wide text-[var(--text-secondary)] mb-1.5"
      >
        {label}
      </label>

      <div
        className={`flex items-center gap-2 rounded-xl border bg-[var(--bg-subtle)] px-3.5 py-2.5 transition-all duration-150 ${
          isOpen
            ? "border-[var(--accent)] ring-2 ring-[var(--accent-soft)]"
            : "border-[var(--border-color)] hover:border-[var(--text-muted)]"
        }`}
        onClick={() => {
          setIsOpen(true);
          inputRef.current?.focus();
        }}
      >
        <Search className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          aria-expanded={isOpen}
          aria-autocomplete="list"
          value={isOpen ? query : selectedDrug ? selectedDrug.name : ""}
          placeholder={selectedDrug ? selectedDrug.name : placeholder}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!isOpen) setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          className="w-full bg-transparent text-sm font-medium text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
        />

        {selectedDrug && !isOpen ? (
          <button
            type="button"
            aria-label={`Clear ${label}`}
            onClick={(e) => {
              e.stopPropagation();
              onChange("");
              setQuery("");
              inputRef.current?.focus();
            }}
            className="rounded p-0.5 text-[var(--text-muted)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-colors"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : (
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-[var(--text-muted)] transition-transform duration-150 ${
              isOpen ? "rotate-180" : ""
            }`}
          />
        )}
      </div>

      {isOpen && (
        <ul
          role="listbox"
          className="animate-dropdown-enter absolute z-30 mt-1.5 max-h-60 w-full overflow-auto rounded-xl border border-[var(--border-color)] bg-[var(--bg-surface)] py-1 shadow-xl"
        >
          {filtered.length === 0 ? (
            <li className="px-3.5 py-2.5 text-sm text-[var(--text-muted)]">
              No matching drugs found
            </li>
          ) : (
            filtered.map((drug, idx) => {
              const isDisabled = drug.name === disabledValue;
              const isSelected = drug.name === value;
              const isActive = idx === activeIndex;

              return (
                <li
                  key={drug.id}
                  role="option"
                  aria-selected={isSelected}
                  aria-disabled={isDisabled}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    if (!isDisabled) selectDrug(drug);
                  }}
                  className={`flex items-center justify-between px-3.5 py-2 text-sm transition-colors ${
                    isDisabled
                      ? "cursor-not-allowed opacity-35 text-[var(--text-muted)]"
                      : isActive
                        ? "cursor-pointer bg-[var(--accent-soft)] text-[var(--accent)] font-medium"
                        : isSelected
                          ? "cursor-pointer bg-[var(--bg-subtle)] font-semibold text-[var(--text-primary)]"
                          : "cursor-pointer text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                  }`}
                >
                  <span>{drug.name}</span>
                  <span className="font-mono text-xs text-[var(--text-muted)] tabular-nums">
                    #{String(drug.id).padStart(2, "0")}
                  </span>
                </li>
              );
            })
          )}
        </ul>
      )}
    </div>
  );
}
