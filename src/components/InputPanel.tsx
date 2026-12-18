"use client";

import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Code2,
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
  onFormatJson: () => void;
  onAnalyze: () => void;
  isAnalyzing: boolean;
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
    activeCls: "bg-[#111111] text-[#F6F5F1] border-[#111111] shadow-sm",
    idleCls:
      "border-[#E4E2DC] bg-[#F6F5F1] text-[#52504B] hover:border-[#111111]/40 hover:text-[#111111]",
    dotCls: "bg-emerald-500",
  },
  ineligible: {
    icon: XCircle,
    activeCls: "bg-[#111111] text-[#F6F5F1] border-[#111111] shadow-sm",
    idleCls:
      "border-[#E4E2DC] bg-[#F6F5F1] text-[#52504B] hover:border-[#111111]/40 hover:text-[#111111]",
    dotCls: "bg-rose-500",
  },
  insufficient_info: {
    icon: HelpCircle,
    activeCls: "bg-[#111111] text-[#F6F5F1] border-[#111111] shadow-sm",
    idleCls:
      "border-[#E4E2DC] bg-[#F6F5F1] text-[#52504B] hover:border-[#111111]/40 hover:text-[#111111]",
    dotCls: "bg-amber-500",
  },
};

function PoolDocumentCard({
  record,
  classifiedRole,
  isCited,
  isSuperseded,
}: {
  record: DocumentRecord;
  classifiedRole?: DocRole;
  isCited: boolean;
  isSuperseded: boolean;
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

  const visibleFields = expanded ? keyFields : keyFields.slice(0, 4);
  const hiddenCount = keyFields.length - visibleFields.length;

  return (
    <SpotlightCard
      className={`rounded-xl border p-3.5 transition-all duration-200 ${
        isSuperseded
          ? "border-[#E4E2DC] bg-[#F6F5F1]/70 opacity-60 hover:opacity-90"
          : isCited
          ? "border-[#111111]/25 bg-[#FFFFFF] shadow-[0_2px_12px_-6px_rgba(17,17,17,0.1)] hover:border-[#FF4D2D]/45"
          : "border-[#E4E2DC] bg-[#FFFFFF] hover:border-[#111111]/25"
      }`}
    >
      {/* Top row: mono ID + source + authority pill */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="shrink-0 rounded-md border border-[#E4E2DC] bg-[#F6F5F1] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#111111]">
            {record.id}
          </span>
          {record.source && (
            <span className="truncate text-[11px] text-[#78746C]">
              {record.source}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {isSuperseded && (
            <span className="rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 font-mono text-[10px] font-medium text-rose-700 line-through">
              Superseded
            </span>
          )}
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-medium ${authority.badgeClass}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${authority.dotClass}`} />
            {authority.shortLabel}
          </span>
        </div>
      </div>

      {/* Title */}
      <h4
        className={`mt-2 text-[13.5px] font-semibold leading-snug tracking-[-0.01em] ${
          isSuperseded
            ? "text-[#78746C] line-through decoration-[#A8A49B]"
            : "text-[#111111]"
        }`}
      >
        {record.title}
      </h4>

      {/* Text snippet for custom text-only docs */}
      {typeof record.text === "string" &&
        record.text.trim().length > 0 &&
        keyFields.length === 0 && (
          <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#52504B]">
            {record.text}
          </p>
        )}

      {/* Key field chips */}
      {visibleFields.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {visibleFields.map(([key, value]) => {
            const formatted = formatRecordValue(value);
            return (
              <span
                key={key}
                title={`${key}: ${formatted}`}
                className="inline-flex max-w-full items-center gap-1 rounded-md border border-[#ECEAE4] bg-[#FAF9F6] px-2 py-0.5 text-[11px]"
              >
                <span className="shrink-0 font-mono text-[10px] text-[#78746C]">
                  {formatFieldLabel(key)}:
                </span>
                <span
                  className={`truncate font-medium ${
                    value === null
                      ? "italic text-amber-700"
                      : "text-[#111111]"
                  }`}
                >
                  {formatted}
                </span>
              </span>
            );
          })}
        </div>
      )}

      {keyFields.length > 4 && (
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-[#78746C] transition-colors hover:text-[#111111] cursor-pointer"
        >
          <span>
            {expanded
              ? "Show fewer"
              : `+${hiddenCount} more ${hiddenCount === 1 ? "field" : "fields"}`}
          </span>
          <ChevronDown
            className={`h-3 w-3 transition-transform duration-200 ${
              expanded ? "rotate-180" : ""
            }`}
          />
        </button>
      )}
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
  onFormatJson,
  onAnalyze,
  isAnalyzing,
}: InputPanelProps) {
  const [poolView, setPoolView] = useState<PoolViewMode>("cards");

  const recordCount = documents.length;
  const canAnalyze =
    !isAnalyzing &&
    question.trim().length > 0 &&
    jsonText.trim().length > 0 &&
    !jsonError &&
    recordCount > 0;

  return (
    <section className="flex flex-col gap-6 rounded-2xl border border-[#E4E2DC] bg-[#FFFFFF] p-5 shadow-[0_14px_40px_-24px_rgba(17,17,17,0.14)] sm:p-6">
      {/* Quick Sample Cases */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#52504B]">
            Sample Cases
          </h2>
          {activeSampleId && (
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#78746C]">
              Active preset
            </span>
          )}
        </div>

        <div
          role="tablist"
          aria-label="Sample eligibility cases"
          className="grid grid-cols-3 gap-2"
        >
          {samples.map((sample) => {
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
                title={sample.description}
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
      </div>

      {/* Question Input */}
      <div className="flex flex-col gap-2">
        <label
          htmlFor="eligibility-question"
          className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#52504B]"
        >
          Eligibility Question
        </label>
        <textarea
          id="eligibility-question"
          rows={2}
          value={question}
          onChange={(e) => onQuestionChange(e.target.value)}
          placeholder="e.g., Is Aarav Sharma (22CS1042) eligible to sit for the ApexCloud Systems SDE-1 drive?"
          className="w-full resize-none rounded-xl border border-[#E4E2DC] bg-[#FAF9F6] px-3.5 py-3 text-sm leading-relaxed text-[#111111] placeholder:text-[#9A968E] transition-colors focus:border-[#111111] focus:bg-[#FFFFFF] focus:outline-none"
        />
      </div>

      {/* Context Pool */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#52504B]">
              Context Pool
            </span>
            {jsonError ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 font-mono text-[10px] font-medium text-rose-700">
                <AlertCircle className="h-3 w-3" />
                Invalid JSON
              </span>
            ) : (
              <span className="rounded-full border border-[#E4E2DC] bg-[#F6F5F1] px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-[#52504B]">
                {recordCount} {recordCount === 1 ? "doc" : "docs"}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {poolView === "json" && (
              <button
                type="button"
                onClick={onFormatJson}
                disabled={Boolean(jsonError) || !jsonText.trim()}
                className="inline-flex items-center gap-1 rounded-full border border-[#E4E2DC] bg-[#F6F5F1] px-2.5 py-1 text-[11px] font-medium text-[#52504B] transition-colors hover:border-[#111111] hover:text-[#111111] disabled:cursor-not-allowed disabled:opacity-40 cursor-pointer"
              >
                <Code2 className="h-3 w-3" />
                Format
              </button>
            )}

            {/* Cards | Raw JSON toggle */}
            <div className="inline-flex rounded-full border border-[#E4E2DC] bg-[#F6F5F1] p-0.5">
              <button
                type="button"
                onClick={() => setPoolView("cards")}
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium transition-all duration-150 cursor-pointer ${
                  poolView === "cards"
                    ? "bg-[#111111] text-[#F6F5F1] shadow-sm"
                    : "text-[#52504B] hover:text-[#111111]"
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
                    ? "bg-[#111111] text-[#F6F5F1] shadow-sm"
                    : "text-[#52504B] hover:text-[#111111]"
                }`}
              >
                <FileCode2 className="h-3 w-3" />
                Raw JSON
              </button>
            </div>
          </div>
        </div>

        {poolView === "cards" ? (
          <div className="flex flex-col gap-2">
            {jsonError ? (
              <div className="flex flex-col items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
                <div className="flex items-center gap-2 font-semibold">
                  <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
                  <span>Could not parse Context Pool JSON</span>
                </div>
                <p className="font-mono text-[11px] text-rose-700">{jsonError}</p>
                <button
                  type="button"
                  onClick={() => setPoolView("json")}
                  className="mt-1 rounded-full border border-rose-300 bg-white px-3 py-1 text-[11px] font-medium text-rose-800 transition hover:bg-rose-100 cursor-pointer"
                >
                  Open Raw JSON to fix
                </button>
              </div>
            ) : documents.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#D4D1C8] bg-[#FAF9F6] px-4 py-10 text-center">
                <p className="text-xs font-medium text-[#52504B]">
                  No documents in context pool
                </p>
                <button
                  type="button"
                  onClick={() => setPoolView("json")}
                  className="mt-2 text-xs font-semibold text-[#111111] underline decoration-[#FF4D2D] underline-offset-4 cursor-pointer"
                >
                  Paste JSON documents
                </button>
              </div>
            ) : (
              <div className="cw-scroll flex max-h-[440px] flex-col gap-2.5 overflow-y-auto pr-1">
                {documents.map((doc) => (
                  <PoolDocumentCard
                    key={doc.id}
                    record={doc}
                    classifiedRole={classificationById?.get(doc.id)}
                    isCited={Boolean(citedIds?.has(doc.id))}
                    isSuperseded={Boolean(supersededIds?.has(doc.id))}
                  />
                ))}
              </div>
            )}

            <p className="pt-0.5 text-[11px] text-[#78746C]">
              Switch to{" "}
              <button
                type="button"
                onClick={() => setPoolView("json")}
                className="font-semibold text-[#111111] underline decoration-[#CFCCC3] underline-offset-2 transition-colors hover:decoration-[#FF4D2D] cursor-pointer"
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
              rows={15}
              spellCheck={false}
              value={jsonText}
              onChange={(e) => onJsonTextChange(e.target.value)}
              placeholder='[ { "id": "DOC-01", "title": "Academic Transcript", "cgpa": 8.5 } ]'
              className={`cw-scroll w-full resize-y rounded-xl border bg-[#FAF9F6] px-3.5 py-3 font-mono text-xs leading-relaxed text-[#111111] placeholder:text-[#9A968E] transition-colors focus:bg-[#FFFFFF] focus:outline-none ${
                jsonError
                  ? "border-rose-400 focus:border-rose-600"
                  : "border-[#E4E2DC] focus:border-[#111111]"
              }`}
            />
            {jsonError && (
              <p className="flex items-start gap-1.5 text-xs text-rose-700">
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
        onClick={onAnalyze}
        disabled={!canAnalyze}
        className="group relative flex w-full items-center justify-center gap-2 overflow-hidden rounded-full bg-[#111111] px-5 py-3.5 text-sm font-semibold text-[#F6F5F1] shadow-[0_14px_28px_-14px_rgba(17,17,17,0.45)] transition-colors duration-200 hover:bg-[#FF4D2D] disabled:cursor-not-allowed disabled:bg-[#E4E2DC] disabled:text-[#8A867E] disabled:shadow-none cursor-pointer"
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
