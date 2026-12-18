"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  FileCode2,
  HelpCircle,
  LayoutGrid,
  Loader2,
  Play,
  XCircle,
} from "lucide-react";
import {
  formatFieldLabel,
  formatRecordValue,
  inferDocumentAuthority,
} from "./authority";
import { MagneticButton } from "./MagneticButton";
import { smoothScrollContainerTo } from "./SmoothScroll";
import { SpotlightCard } from "./SpotlightCard";
import type { DocRole, DocumentRecord, SampleCase, VerdictType } from "./types";

interface InputPanelProps {
  question: string;
  onQuestionChange: (val: string) => void;
  jsonText: string;
  onJsonTextChange: (val: string) => void;
  jsonError: string | null;
  documents: DocumentRecord[];
  classificationById?: Map<string, DocRole>;
  citedIds?: Set<string>;
  supersededIds?: Set<string>;
  samples: SampleCase[];
  activeSampleId: VerdictType | null;
  onSelectSample: (sample: SampleCase) => void;
  onAnalyze: () => void;
  isAnalyzing: boolean;
  hoveredDocId: string | null;
  autoScrollDocId?: string | null;
  onHoverDoc: (id: string | null) => void;
}

type PoolViewMode = "cards" | "json";

const SAMPLE_META: Record<
  VerdictType,
  {
    icon: React.ComponentType<{ className?: string }>;
    activeCls: string;
    idleCls: string;
    dotCls: string;
  }
> = {
  eligible: {
    icon: CheckCircle2,
    activeCls:
      "bg-[var(--inverse-bg)] text-[var(--inverse-fg)] border-[var(--inverse-bg)] shadow-sm",
    idleCls:
      "border-[var(--border-hairline)] bg-[var(--background)] text-[var(--ink-secondary)] hover:border-[var(--foreground)]/40 hover:text-[var(--foreground)]",
    dotCls: "bg-emerald-500 dark:bg-emerald-400",
  },
  ineligible: {
    icon: XCircle,
    activeCls:
      "bg-[var(--inverse-bg)] text-[var(--inverse-fg)] border-[var(--inverse-bg)] shadow-sm",
    idleCls:
      "border-[var(--border-hairline)] bg-[var(--background)] text-[var(--ink-secondary)] hover:border-[var(--foreground)]/40 hover:text-[var(--foreground)]",
    dotCls: "bg-rose-500 dark:bg-rose-400",
  },
  insufficient_info: {
    icon: HelpCircle,
    activeCls:
      "bg-[var(--inverse-bg)] text-[var(--inverse-fg)] border-[var(--inverse-bg)] shadow-sm",
    idleCls:
      "border-[var(--border-hairline)] bg-[var(--background)] text-[var(--ink-secondary)] hover:border-[var(--foreground)]/40 hover:text-[var(--foreground)]",
    dotCls: "bg-amber-500 dark:bg-amber-400",
  },
};

function buildCardSummary(
  record: DocumentRecord,
  keyFields: Array<[string, unknown]>
): string {
  if (typeof record.text === "string" && record.text.trim().length > 0) {
    return record.text.trim();
  }
  if (keyFields.length === 0) return "";
  return keyFields
    .slice(0, 4)
    .map(([k, v]) => `${formatFieldLabel(k)}: ${formatRecordValue(v)}`)
    .join(" · ");
}

function PoolDocumentCard({
  record,
  classifiedRole,
  isCited,
  isSuperseded,
  isHighlighted,
  isDimmedByHover,
  onHoverChange,
}: {
  record: DocumentRecord;
  classifiedRole?: DocRole;
  isCited: boolean;
  isSuperseded: boolean;
  isHighlighted: boolean;
  isDimmedByHover: boolean;
  onHoverChange: (id: string | null) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const authority = inferDocumentAuthority(record, classifiedRole);

  const keyFields = useMemo(
    () =>
      Object.entries(record).filter(
        ([k]) => !["id", "title", "category", "source", "text"].includes(k)
      ),
    [record]
  );

  const summary = useMemo(
    () => buildCardSummary(record, keyFields),
    [record, keyFields]
  );

  const toggle = () => setExpanded((prev) => !prev);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      toggle();
    }
  };

  return (
    <SpotlightCard
      role="button"
      tabIndex={0}
      ariaExpanded={expanded}
      dataDocId={record.id}
      onClick={toggle}
      onKeyDown={handleKeyDown}
      onMouseEnter={() => onHoverChange(record.id)}
      onMouseLeave={() => onHoverChange(null)}
      className={`shrink-0 cursor-pointer rounded-xl border p-3.5 text-left transition-[color,background-color,border-color,opacity] duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D2D]/40 ${
        isHighlighted
          ? "border-[#FF4D2D] bg-[var(--accent-soft)] opacity-100 ring-2 ring-[#FF4D2D]/20 shadow-[0_6px_20px_-8px_rgba(255,77,45,0.28)]"
          : isDimmedByHover
          ? "border-[var(--border-hairline)] bg-[var(--surface)] opacity-45 hover:opacity-100"
          : isSuperseded
          ? "border-[var(--border-hairline)] bg-[var(--background)]/75 opacity-65 hover:opacity-95"
          : isCited
          ? "border-[var(--foreground)]/25 bg-[var(--surface)] shadow-[0_2px_12px_-6px_rgba(0,0,0,0.18)] hover:border-[#FF4D2D]/50"
          : "border-[var(--border-hairline)] bg-[var(--surface)] hover:border-[var(--foreground)]/30 hover:bg-[var(--surface-tint)]"
      }`}
    >
      {/* Top row: mono ID + source + authority pill + chevron */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="shrink-0 rounded-md border border-[var(--border-hairline)] bg-[var(--background)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--foreground)]">
            {record.id}
          </span>
          {record.source && (
            <span className="truncate text-[11px] text-[var(--ink-muted)]">
              {record.source}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {isSuperseded && (
            <span className="rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 font-mono text-[10px] font-medium text-rose-700 line-through dark:border-rose-500/35 dark:bg-rose-950/60 dark:text-rose-300">
              Superseded
            </span>
          )}
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-medium ${authority.badgeClass}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${authority.dotClass}`} />
            {authority.shortLabel}
          </span>
          <ChevronDown
            className={`h-3.5 w-3.5 text-[var(--ink-muted)] transition-transform duration-200 ${
              expanded ? "rotate-180 text-[var(--foreground)]" : ""
            }`}
          />
        </div>
      </div>

      {/* Document Title */}
      <h4
        className={`mt-2 text-[13.5px] font-semibold leading-snug tracking-[-0.01em] ${
          isSuperseded
            ? "text-[var(--ink-muted)] line-through decoration-[var(--ink-strikethrough)]"
            : "text-[var(--foreground)]"
        }`}
      >
        {record.title}
      </h4>

      {/* Compact 1-2 line summary / key fields preview */}
      {summary && (
        <p className="mt-1 line-clamp-2 text-[12px] leading-relaxed text-[var(--ink-secondary)]">
          {summary}
        </p>
      )}

      {/* Expandable full JSON view */}
      <div className="cw-accordion" data-open={expanded}>
        <div className="cw-accordion-inner">
          <div
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
            className="mt-3 cursor-text"
          >
            <div className="mb-1 flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-[var(--ink-muted)]">
              <span>Full JSON</span>
              <span>{record.category}</span>
            </div>
            <pre
              data-smooth-scroll
              className="cw-scroll max-h-56 overflow-auto overscroll-contain rounded-lg border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-3 font-mono text-[11px] leading-relaxed text-[var(--ink-body)]"
            >
              {JSON.stringify(record, null, 2)}
            </pre>
          </div>
        </div>
      </div>
    </SpotlightCard>
  );
}

export function InputPanel({
  question,
  onQuestionChange,
  jsonText,
  onJsonTextChange,
  jsonError,
  documents,
  classificationById,
  citedIds,
  supersededIds,
  samples,
  activeSampleId,
  onSelectSample,
  onAnalyze,
  isAnalyzing,
  hoveredDocId,
  autoScrollDocId = null,
  onHoverDoc,
}: InputPanelProps) {
  const [poolView, setPoolView] = useState<PoolViewMode>("cards");
  const poolScrollRef = useRef<HTMLDivElement | null>(null);

  // Smart auto-scroll: only center a linked card when it is completely out of view
  useEffect(() => {
    if (!autoScrollDocId || poolView !== "cards") return;

    const timer = window.setTimeout(() => {
      const container = poolScrollRef.current;
      if (!container) return;

      const cards = container.querySelectorAll<HTMLElement>("[data-doc-id]");
      let targetCard: HTMLElement | null = null;
      for (const node of cards) {
        if (node.dataset.docId === autoScrollDocId) {
          targetCard = node;
          break;
        }
      }
      if (!targetCard) return;

      const containerRect = container.getBoundingClientRect();
      const cardRect = targetCard.getBoundingClientRect();

      const isFullyVisible =
        cardRect.top >= containerRect.top &&
        cardRect.bottom <= containerRect.bottom;
      if (isFullyVisible) return;

      const isCompletelyOutOfView =
        cardRect.bottom <= containerRect.top ||
        cardRect.top >= containerRect.bottom;
      if (!isCompletelyOutOfView) return;

      const offsetInsideContainer =
        cardRect.top - containerRect.top + container.scrollTop;
      const targetScrollTop =
        offsetInsideContainer - (container.clientHeight - cardRect.height) / 2;

      smoothScrollContainerTo(container, targetScrollTop);
    }, 60);

    return () => window.clearTimeout(timer);
  }, [autoScrollDocId, poolView]);

  const recordCount = documents.length;
  const canAnalyze =
    !isAnalyzing &&
    question.trim().length > 0 &&
    jsonText.trim().length > 0 &&
    !jsonError &&
    recordCount > 0;

  return (
    <section className="flex flex-col gap-6 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-5 shadow-[var(--card-shadow)] sm:p-6">
      {/* Quick Sample Cases */}
      <div
        role="tablist"
        aria-label="Sample eligibility cases"
        className="grid grid-cols-3 gap-2"
      >
        {samples.map((sample, idx) => {
          const meta = SAMPLE_META[sample.id];
          const isActive = activeSampleId === sample.id;

          return (
            <MagneticButton
              key={sample.id}
              role="tab"
              type="button"
              strength={0.18}
              ariaSelected={isActive}
              dataCursor="LOAD"
              onClick={() => onSelectSample(sample)}
              title={`${sample.description} (Shortcut: ${idx + 1})`}
              className={`flex items-center justify-center gap-1.5 rounded-full border px-2.5 py-2 text-xs font-medium transition-colors duration-200 cursor-pointer ${
                isActive ? meta.activeCls : meta.idleCls
              }`}
            >
              <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${meta.dotCls}`} />
              <span className="truncate">{sample.label}</span>
            </MagneticButton>
          );
        })}
      </div>

      {/* Question Input */}
      <div className="flex flex-col gap-2">
        <label
          htmlFor="eligibility-question"
          className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-secondary)]"
        >
          Eligibility Question
        </label>
        <textarea
          id="eligibility-question"
          rows={2}
          value={question}
          onChange={(e) => onQuestionChange(e.target.value)}
          placeholder="e.g., Is Aarav Sharma (22CS1042) eligible to sit for the ApexCloud Systems SDE-1 drive?"
          className="w-full resize-none rounded-xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] px-3.5 py-3 text-sm leading-relaxed text-[var(--foreground)] placeholder:text-[var(--ink-subtle)] transition-colors focus:border-[var(--foreground)] focus:bg-[var(--surface)] focus:outline-none"
        />
      </div>

      {/* Context Pool */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--ink-secondary)]">
              Context Pool
            </span>
            {jsonError ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 font-mono text-[10px] font-medium text-rose-700 dark:border-rose-500/35 dark:bg-rose-950/60 dark:text-rose-300">
                <AlertCircle className="h-3 w-3" />
                Invalid JSON
              </span>
            ) : (
              <span className="rounded-full border border-[var(--border-hairline)] bg-[var(--background)] px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-[var(--ink-secondary)]">
                {recordCount} {recordCount === 1 ? "doc" : "docs"}
              </span>
            )}
          </div>

          {/* Cards | Raw JSON toggle */}
          <div className="inline-flex rounded-full border border-[var(--border-hairline)] bg-[var(--background)] p-0.5">
              <button
                type="button"
                onClick={() => setPoolView("cards")}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium transition-all duration-150 cursor-pointer ${
                  poolView === "cards"
                    ? "bg-[var(--inverse-bg)] text-[var(--inverse-fg)] shadow-sm"
                    : "text-[var(--ink-secondary)] hover:text-[var(--foreground)]"
                }`}
              >
                <LayoutGrid className="h-3 w-3" />
                Cards
              </button>
              <button
                type="button"
                onClick={() => setPoolView("json")}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium transition-all duration-150 cursor-pointer ${
                  poolView === "json"
                    ? "bg-[var(--inverse-bg)] text-[var(--inverse-fg)] shadow-sm"
                    : "text-[var(--ink-secondary)] hover:text-[var(--foreground)]"
                }`}
              >
                <FileCode2 className="h-3 w-3" />
                Raw JSON
              </button>
          </div>
        </div>

        {poolView === "cards" ? (
          <div className="flex flex-col gap-2">
            {jsonError ? (
              <div className="flex flex-col items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800 dark:border-rose-500/35 dark:bg-rose-950/40 dark:text-rose-200">
                <div className="flex items-center gap-2 font-semibold">
                  <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                  <span>Could not parse Context Pool JSON</span>
                </div>
                <p className="font-mono text-[11px] text-rose-700 dark:text-rose-300">
                  {jsonError}
                </p>
                <button
                  type="button"
                  onClick={() => setPoolView("json")}
                  className="mt-1 rounded-full border border-rose-300 bg-white px-3 py-1 text-[11px] font-medium text-rose-800 transition hover:bg-rose-100 cursor-pointer dark:border-rose-500/40 dark:bg-rose-950/60 dark:text-rose-200 dark:hover:bg-rose-900/60"
                >
                  Open Raw JSON to fix
                </button>
              </div>
            ) : documents.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-dashed)] bg-[var(--surface-subtle)] px-4 py-10 text-center">
                <p className="text-xs font-medium text-[var(--ink-secondary)]">
                  No documents in context pool
                </p>
                <button
                  type="button"
                  onClick={() => setPoolView("json")}
                  className="mt-2 text-xs font-semibold text-[var(--foreground)] underline decoration-[#FF4D2D] underline-offset-4 cursor-pointer"
                >
                  Paste JSON documents
                </button>
              </div>
            ) : (
              <div
                ref={poolScrollRef}
                data-smooth-scroll
                className="cw-scroll flex max-h-[460px] flex-col gap-2.5 overflow-y-auto overscroll-contain pr-1.5"
              >
                {documents.map((doc) => (
                  <PoolDocumentCard
                    key={doc.id}
                    record={doc}
                    classifiedRole={classificationById?.get(doc.id)}
                    isCited={Boolean(citedIds?.has(doc.id))}
                    isSuperseded={Boolean(supersededIds?.has(doc.id))}
                    isHighlighted={hoveredDocId === doc.id}
                    isDimmedByHover={
                      hoveredDocId !== null && hoveredDocId !== doc.id
                    }
                    onHoverChange={onHoverDoc}
                  />
                ))}
              </div>
            )}

            <p className="pt-0.5 text-[11px] text-[var(--ink-muted)]">
              Switch to{" "}
              <button
                type="button"
                onClick={() => setPoolView("json")}
                className="font-semibold text-[var(--foreground)] underline decoration-[var(--border-strong)] underline-offset-2 transition-colors hover:decoration-[#FF4D2D] cursor-pointer"
              >
                Raw JSON
              </button>{" "}
              to edit or paste custom documents.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-1.5">
            <textarea
              id="json-documents"
              data-smooth-scroll
              rows={15}
              spellCheck={false}
              value={jsonText}
              onChange={(e) => onJsonTextChange(e.target.value)}
              placeholder='[ { "id": "DOC-01", "title": "Academic Transcript", "cgpa": 8.5 } ]'
              className={`cw-scroll w-full resize-y overscroll-contain rounded-xl border bg-[var(--surface-subtle)] px-3.5 py-3 font-mono text-xs leading-relaxed text-[var(--foreground)] placeholder:text-[var(--ink-subtle)] transition-colors focus:bg-[var(--surface)] focus:outline-none ${
                jsonError
                  ? "border-rose-400 focus:border-rose-600 dark:border-rose-500/70 dark:focus:border-rose-400"
                  : "border-[var(--border-hairline)] focus:border-[var(--foreground)]"
              }`}
            />
            {jsonError && (
              <p className="flex items-start gap-1.5 text-xs text-rose-700 dark:text-rose-400">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{jsonError}</span>
              </p>
            )}
          </div>
        )}
      </div>

      {/* Magnetic Analyze Eligibility CTA */}
      <MagneticButton
        type="button"
        strength={0.2}
        dataCursor="RUN"
        title="Analyze Eligibility (Ctrl/Cmd + Enter)"
        onClick={onAnalyze}
        disabled={!canAnalyze}
        className="group relative flex w-full items-center justify-center gap-2 overflow-hidden rounded-full bg-[var(--inverse-bg)] px-5 py-3.5 text-sm font-semibold text-[var(--inverse-fg)] shadow-[var(--btn-shadow-full)] transition-colors duration-200 hover:bg-[#FF4D2D] hover:text-[#F6F5F1] disabled:cursor-not-allowed disabled:bg-[var(--border-hairline)] disabled:text-[var(--ink-disabled)] disabled:shadow-none cursor-pointer"
      >
        {isAnalyzing ? (
          <>
            <span
              aria-hidden="true"
              className="cw-scan-bar pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/25 to-transparent"
            />
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>Filtering Context &amp; Analyzing...</span>
          </>
        ) : (
          <>
            <Play className="h-3.5 w-3.5 fill-current transition-transform duration-200 group-hover:scale-110" />
            <span>Analyze Eligibility</span>
          </>
        )}
      </MagneticButton>
    </section>
  );
}
