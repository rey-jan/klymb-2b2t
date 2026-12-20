"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  BookOpen,
  ChevronDown,
  FileMinus2,
  GraduationCap,
  Inbox,
  Sparkles,
  Tag,
  Upload,
  X,
} from "lucide-react";
import {
  formatFieldLabel,
  formatRecordValue,
  inferDocumentAuthority,
} from "./authority";
import {
  DOC_GROUP_META,
  DOC_GROUP_ORDER,
  buildSuggestedQuestion,
  getDocChipLabel,
  resolveDocGroup,
  type DocGroupTag,
} from "./docGrouping";
import { SpotlightCard } from "./SpotlightCard";
import type { DocRole, DocumentRecord } from "./types";

export interface RecentlyHighlightedDocs {
  ids: string[];
  kind: "added" | "removed";
  token: number;
}

interface InputPanelProps {
  jsonError: string | null;
  documents: DocumentRecord[];
  manualGroupTags: Record<string, DocGroupTag>;
  onChangeDocGroup: (docId: string, tag: DocGroupTag) => void;
  onRemoveDoc: (docId: string) => void;
  onOpenUploadModal: () => void;
  onDropFiles?: (files: File[]) => void;
  onSmartFillQuestion: (suggested: string, force?: boolean) => void;
  removedDocs?: DocumentRecord[];
  activeTwistDocIds?: Set<string>;
  classificationById?: Map<string, DocRole>;
  citedIds?: Set<string>;
  supersededIds?: Set<string>;
  uploadStatus: { kind: "ok" | "error"; message: string } | null;
  recentlyHighlighted?: RecentlyHighlightedDocs | null;
  hoveredDocId: string | null;
  focusedDocId?: string | null;
  onFocusDocChange?: (id: string | null) => void;
  onHoverDoc: (id: string | null) => void;
  questionMatchedIds?: Set<string>;
}

function DocChip({
  record,
  group,
  isSelected,
  isCited,
  isSuperseded,
  isHighlighted,
  isQuestionMatch,
  isQuestionDimmed,
  isJustAdded,
  isTwistAdded,
  onSelect,
  onRemove,
  onHoverChange,
}: {
  record: DocumentRecord;
  group: DocGroupTag;
  isSelected: boolean;
  isCited: boolean;
  isSuperseded: boolean;
  isHighlighted: boolean;
  isQuestionMatch: boolean;
  isQuestionDimmed: boolean;
  isJustAdded: boolean;
  isTwistAdded: boolean;
  onSelect: () => void;
  onRemove: () => void;
  onHoverChange: (id: string | null) => void;
}) {
  const meta = DOC_GROUP_META[group];
  const label = getDocChipLabel(record);
  const brightRing = isSelected || isHighlighted || isJustAdded || isQuestionMatch;

  return (
    <div
      data-doc-id={record.id}
      onClick={(e) => e.stopPropagation()}
      onMouseEnter={() => onHoverChange(record.id)}
      onMouseLeave={() => onHoverChange(null)}
      className={`cw-glow cw-glow-sm group inline-flex max-w-full items-center gap-1 rounded-full border py-1 pr-1.5 pl-2.5 text-[12px] font-medium transition-all duration-150 ${
        brightRing
          ? isQuestionMatch && !isSelected && !isHighlighted
            ? "border-[#FF4D2D] bg-[var(--accent-soft)] text-[var(--foreground)] ring-2 ring-[#FF4D2D]/35 opacity-100"
            : "border-[#FF4D2D] bg-[var(--accent-soft)] text-[var(--foreground)] ring-1 ring-[#FF4D2D]/35 opacity-100"
          : isQuestionDimmed
          ? `${meta.chipClass} opacity-40 hover:opacity-90`
          : isSuperseded
          ? "border-[var(--border-hairline)] bg-[var(--surface-subtle)] text-[var(--ink-muted)] opacity-70"
          : isCited
          ? meta.activeChipClass
          : meta.chipClass
      }`}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onSelect();
        }}
        title={`${record.title} — click to peek or edit tag`}
        className="flex min-w-0 items-center gap-1.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D2D] rounded-full cursor-pointer"
      >
        <span
          aria-hidden="true"
          className={`h-1.5 w-1.5 shrink-0 rounded-full ${
            isSuperseded ? "bg-[var(--ink-strikethrough)]" : meta.dotClass
          }`}
        />
        <span
          className={`truncate max-w-[200px] sm:max-w-[230px] ${
            isSuperseded ? "line-through decoration-[var(--ink-strikethrough)]" : ""
          }`}
        >
          {label}
        </span>
        {(isJustAdded || isTwistAdded) && (
          <span className="cw-live-badge shrink-0 rounded-full bg-[#FF4D2D]/15 px-1.5 py-0.5 text-[9.5px] font-semibold leading-none text-[var(--accent-text)]">
            New
          </span>
        )}
      </button>

      <button
        type="button"
        aria-label={`Remove ${record.title}`}
        title="Remove this doc"
        onClick={(e) => {
          e.stopPropagation();
          onRemove();
        }}
        className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full text-[var(--ink-muted)] transition-colors hover:bg-black/10 hover:text-[var(--foreground)] dark:hover:bg-white/15 cursor-pointer"
      >
        <X className="h-3 w-3" />
      </button>
    </div>
  );
}

export function InputPanel({
  jsonError,
  documents,
  manualGroupTags,
  onChangeDocGroup,
  onRemoveDoc,
  onOpenUploadModal,
  onDropFiles,
  onSmartFillQuestion,
  removedDocs = [],
  activeTwistDocIds,
  classificationById,
  citedIds,
  supersededIds,
  uploadStatus,
  recentlyHighlighted = null,
  hoveredDocId,
  focusedDocId = null,
  onFocusDocChange,
  onHoverDoc,
  questionMatchedIds,
}: InputPanelProps) {
  const [otherOpen, setOtherOpen] = useState(false);
  const [lastStudentId, setLastStudentId] = useState<string | null>(null);
  const [lastCompanyId, setLastCompanyId] = useState<string | null>(null);
  const [isAddMoreDragOver, setIsAddMoreDragOver] = useState(false);
  const fillClickRef = useRef(0);
  const trayRef = useRef<HTMLDivElement | null>(null);
  const addMoreDragDepthRef = useRef(0);

  useEffect(() => {
    const clearDrag = () => {
      addMoreDragDepthRef.current = 0;
      setIsAddMoreDragOver(false);
    };
    window.addEventListener("dragend", clearDrag);
    window.addEventListener("drop", clearDrag);
    window.addEventListener("blur", clearDrag);
    return () => {
      window.removeEventListener("dragend", clearDrag);
      window.removeEventListener("drop", clearDrag);
      window.removeEventListener("blur", clearDrag);
    };
  }, []);

  const hasDraggedFiles = (e: React.DragEvent<HTMLElement>) =>
    Array.from(e.dataTransfer.types ?? []).includes("Files");

  const handleAddMoreDragEnter = (e: React.DragEvent<HTMLElement>) => {
    if (!hasDraggedFiles(e)) return;
    e.preventDefault();
    addMoreDragDepthRef.current += 1;
    setIsAddMoreDragOver(true);
  };

  const handleAddMoreDragOver = (e: React.DragEvent<HTMLElement>) => {
    if (!hasDraggedFiles(e)) return;
    e.preventDefault();
    if (!isAddMoreDragOver) setIsAddMoreDragOver(true);
  };

  const handleAddMoreDragLeave = (e: React.DragEvent<HTMLElement>) => {
    if (!hasDraggedFiles(e)) return;
    addMoreDragDepthRef.current = Math.max(0, addMoreDragDepthRef.current - 1);
    if (
      addMoreDragDepthRef.current === 0 ||
      !e.currentTarget.contains(e.relatedTarget as Node | null)
    ) {
      addMoreDragDepthRef.current = 0;
      setIsAddMoreDragOver(false);
    }
  };

  const handleAddMoreDrop = (e: React.DragEvent<HTMLElement>) => {
    addMoreDragDepthRef.current = 0;
    setIsAddMoreDragOver(false);
    if (!e.dataTransfer.files?.length) return;
    e.preventDefault();
    const dropped = Array.from(e.dataTransfer.files);
    if (onDropFiles) {
      onDropFiles(dropped);
    } else {
      onOpenUploadModal();
    }
  };

  const hasQuestionMatches = Boolean(
    questionMatchedIds && questionMatchedIds.size > 0
  );

  const peekDocId = focusedDocId;
  const setPeekDocId = (next: string | null) => {
    onFocusDocChange?.(next);
  };

  const grouped = useMemo(() => {
    const student: DocumentRecord[] = [];
    const company_rule: DocumentRecord[] = [];
    const other: DocumentRecord[] = [];
    for (const doc of documents) {
      const g = resolveDocGroup(doc, manualGroupTags);
      if (g === "student") student.push(doc);
      else if (g === "company_rule") company_rule.push(doc);
      else other.push(doc);
    }
    return { student, company_rule, other };
  }, [documents, manualGroupTags]);

  const highlightIdsSet = useMemo(
    () => new Set(recentlyHighlighted?.ids ?? []),
    [recentlyHighlighted]
  );

  const peekDoc = useMemo(
    () => (peekDocId ? documents.find((d) => d.id === peekDocId) ?? null : null),
    [documents, peekDocId]
  );

  // Scroll tray gently into view when a result chip focuses a doc
  useEffect(() => {
    if (!focusedDocId) return;
    const timer = window.setTimeout(() => {
      trayRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }, 40);
    return () => window.clearTimeout(timer);
  }, [focusedDocId]);

  const effectiveOtherOpen =
    otherOpen ||
    Boolean(peekDoc && resolveDocGroup(peekDoc, manualGroupTags) === "other");

  const handleChipSelect = (doc: DocumentRecord, group: DocGroupTag) => {
    setPeekDocId(peekDocId === doc.id ? null : doc.id);

    if (group === "student") {
      setLastStudentId(doc.id);
      const companyDoc =
        grouped.company_rule.find((d) => d.id === lastCompanyId) ?? null;
      if (companyDoc) {
        onSmartFillQuestion(
          buildSuggestedQuestion(doc, companyDoc, fillClickRef.current),
          false
        );
      }
    } else if (group === "company_rule") {
      setLastCompanyId(doc.id);
      const studentDoc =
        grouped.student.find((d) => d.id === lastStudentId) ?? null;
      if (studentDoc) {
        onSmartFillQuestion(
          buildSuggestedQuestion(studentDoc, doc, fillClickRef.current),
          false
        );
      }
    }
  };

  const canSuggestQuestion =
    grouped.student.length > 0 && grouped.company_rule.length > 0;

  const otherMatchedCount = useMemo(() => {
    if (!hasQuestionMatches || !questionMatchedIds) return 0;
    let count = 0;
    for (const doc of grouped.other) {
      if (questionMatchedIds.has(doc.id)) count += 1;
    }
    return count;
  }, [grouped.other, hasQuestionMatches, questionMatchedIds]);

  const handleFillQuestionShortcut = () => {
    const students = grouped.student;
    const companies = grouped.company_rule;
    if (students.length === 0 || companies.length === 0) return;

    const clickIdx = fillClickRef.current;
    fillClickRef.current += 1;
    const phrasingIdx = clickIdx;

    const peekedStudent = peekDoc
      ? students.find((d) => d.id === peekDoc.id) ?? null
      : null;
    const peekedCompany = peekDoc
      ? companies.find((d) => d.id === peekDoc.id) ?? null
      : null;

    let sDoc: DocumentRecord;
    let cDoc: DocumentRecord;

    if (peekedStudent) {
      // Respect the currently selected/highlighted student chip; cycle companies
      sDoc = peekedStudent;
      cDoc = companies[clickIdx % companies.length];
    } else if (peekedCompany) {
      // Respect the currently selected/highlighted company chip; cycle students
      cDoc = peekedCompany;
      sDoc = students[clickIdx % students.length];
    } else {
      // Cycle all (student, company) pairs smoothly on repeat clicks
      const totalPairs = students.length * companies.length;
      const pairIdx = clickIdx % totalPairs;
      sDoc = students[Math.floor(pairIdx / companies.length)];
      cDoc = companies[pairIdx % companies.length];
    }

    setLastStudentId(sDoc.id);
    setLastCompanyId(cDoc.id);
    onSmartFillQuestion(buildSuggestedQuestion(sDoc, cDoc, phrasingIdx), true);
  };

  const peekGroup = peekDoc ? resolveDocGroup(peekDoc, manualGroupTags) : "other";
  const peekAuthority = peekDoc
    ? inferDocumentAuthority(peekDoc, classificationById?.get(peekDoc.id), {
        isCited: Boolean(citedIds?.has(peekDoc.id)),
      })
    : null;
  const peekKeyFields = peekDoc
    ? Object.entries(peekDoc).filter(
        ([k]) => !["id", "title", "category", "source", "text"].includes(k)
      )
    : [];

  return (
    <section
      ref={trayRef}
      aria-labelledby="workspace-tray-heading"
      className="flex flex-1 flex-col gap-3"
    >
      {/* Header row */}
      <div className="flex min-h-[28px] flex-wrap items-center justify-between gap-2 px-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <h3
            id="workspace-tray-heading"
            className="text-[12.5px] font-semibold text-[var(--foreground)]"
          >
            Workspace Docs
          </h3>
          {jsonError ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700 dark:border-rose-500/35 dark:bg-rose-950/60 dark:text-rose-300">
              <AlertCircle aria-hidden="true" className="h-3 w-3" />
              Invalid JSON
            </span>
          ) : (
            <span className="text-[12px] tabular-nums text-[var(--ink-muted)]">
              {documents.length}
              {removedDocs.length > 0 ? ` · ${removedDocs.length} removed` : ""}
            </span>
          )}
        </div>

        <div className="flex items-center">
          <button
            type="button"
            disabled={!canSuggestQuestion}
            onClick={handleFillQuestionShortcut}
            title={
              canSuggestQuestion
                ? "Fill a natural question from your Student & Company docs (click again to cycle)"
                : "Add at least one student and one company/rule doc to auto-fill"
            }
            className="cw-glow cw-glow-sm inline-flex items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--background)] px-2.5 py-1.5 text-[11px] font-medium leading-none text-[var(--ink-secondary)] transition-colors hover:border-[#FF4D2D]/50 hover:text-[var(--foreground)] disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:border-[var(--border-hairline)] disabled:hover:text-[var(--ink-secondary)] cursor-pointer"
          >
            <Sparkles
              aria-hidden="true"
              className={`h-3 w-3 ${
                canSuggestQuestion ? "text-[#FF4D2D]" : "text-[var(--ink-muted)]"
              }`}
            />
            <span>Fill question</span>
          </button>
        </div>
      </div>

      {/* Toast / upload status */}
      {uploadStatus && (
        <p
          role="status"
          aria-live="polite"
          className={`cw-animate-verdict rounded-xl border px-3 py-2 text-xs font-medium ${
            uploadStatus.kind === "error"
              ? "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/35 dark:bg-rose-950/40 dark:text-rose-200"
              : "border-[#FF4D2D]/30 bg-[var(--accent-soft)] text-[var(--foreground)]"
          }`}
        >
          {uploadStatus.message}
        </p>
      )}

      <div
        data-hover-zone="pool"
        className="flex flex-1 flex-col gap-2.5"
      >
        {jsonError ? (
          <div className="flex flex-col items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800 dark:border-rose-500/35 dark:bg-rose-950/40 dark:text-rose-200">
            <div className="flex items-center gap-2 font-semibold">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
              <span>Could not read records JSON</span>
            </div>
            <p className="font-mono text-[11px] text-rose-700 dark:text-rose-300">
              {jsonError}
            </p>
          </div>
        ) : documents.length === 0 && removedDocs.length === 0 ? (
            <SpotlightCard
              as="div"
              role="button"
              tabIndex={0}
              ariaLabel="Open Add docs modal to upload files"
              dataCursor="UPLOAD"
              onClick={onOpenUploadModal}
              onKeyDown={(e) => {
                if (e.target !== e.currentTarget) return;
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onOpenUploadModal();
                }
              }}
              className="flex min-h-[220px] flex-1 cursor-pointer flex-col justify-center overflow-hidden rounded-2xl border border-dashed border-[var(--border-dashed)] bg-[var(--surface-subtle)] px-6 py-8 text-left transition-colors duration-200 hover:border-[#EA580C]/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D2D]/50 sm:px-8"
            >
              <div className="flex items-start gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] text-[var(--ink-muted)]">
                  <Inbox aria-hidden="true" className="h-4.5 w-4.5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-lg font-semibold tracking-[-0.02em] text-[var(--foreground)]">
                    Click to add docs
                  </h3>
                  <p className="mt-1 max-w-[46ch] text-[13.5px] leading-relaxed text-[var(--ink-secondary)]">
                    No docs yet — drop files or paste text
                  </p>
                </div>
              </div>
            </SpotlightCard>
          ) : (
            <div className="flex flex-col gap-2.5">
              {/* Removed docs notice (from Missing doc twist) */}
              {removedDocs.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-dashed border-amber-400/60 bg-amber-50/40 px-3 py-2 dark:border-amber-500/35 dark:bg-amber-950/25">
                  <FileMinus2 className="h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-amber-400" />
                  <span className="text-[11px] font-semibold text-amber-900 dark:text-amber-300">
                    Removed:
                  </span>
                  {removedDocs.map((doc) => (
                    <span
                      key={`removed-${doc.id}`}
                      className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] text-amber-900 line-through decoration-amber-700/60 dark:bg-amber-950/80 dark:text-amber-200"
                    >
                      {doc.title}
                    </span>
                  ))}
                </div>
              )}

              {/* Row 1: Students */}
              <SpotlightCard
                as="div"
                onClick={onOpenUploadModal}
                className="cursor-pointer rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-3"
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <GraduationCap
                      aria-hidden="true"
                      className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400"
                    />
                    <span className="text-[11.5px] font-semibold text-[var(--foreground)]">
                      Students
                    </span>
                    <span className="text-[11px] tabular-nums text-[var(--ink-muted)]">
                      {grouped.student.length}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenUploadModal();
                    }}
                    className="text-[11px] font-medium text-[var(--ink-muted)] hover:text-[var(--foreground)] cursor-pointer"
                  >
                    + Add
                  </button>
                </div>

                {grouped.student.length === 0 ? (
                  <p className="text-[11.5px] text-[var(--ink-muted)]">
                    No student docs tagged yet — add a CV, transcript, or flip a tag below.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {grouped.student.map((doc) => (
                      <DocChip
                        key={doc.id}
                        record={doc}
                        group="student"
                        isSelected={peekDocId === doc.id}
                        isCited={Boolean(citedIds?.has(doc.id))}
                        isSuperseded={Boolean(supersededIds?.has(doc.id))}
                        isHighlighted={hoveredDocId === doc.id}
                        isQuestionMatch={Boolean(questionMatchedIds?.has(doc.id))}
                        isQuestionDimmed={
                          hasQuestionMatches && !questionMatchedIds?.has(doc.id)
                        }
                        isJustAdded={
                          recentlyHighlighted?.kind === "added" &&
                          highlightIdsSet.has(doc.id)
                        }
                        isTwistAdded={Boolean(activeTwistDocIds?.has(doc.id))}
                        onSelect={() => handleChipSelect(doc, "student")}
                        onRemove={() => {
                          if (peekDocId === doc.id) setPeekDocId(null);
                          onRemoveDoc(doc.id);
                        }}
                        onHoverChange={onHoverDoc}
                      />
                    ))}
                  </div>
                )}
              </SpotlightCard>

              {/* Row 2: Companies & Rules */}
              <SpotlightCard
                as="div"
                onClick={onOpenUploadModal}
                className="cursor-pointer rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface-subtle)] p-3"
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <BookOpen
                      aria-hidden="true"
                      className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400"
                    />
                    <span className="text-[11.5px] font-semibold text-[var(--foreground)]">
                      Companies &amp; Rules
                    </span>
                    <span className="text-[11px] tabular-nums text-[var(--ink-muted)]">
                      {grouped.company_rule.length}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenUploadModal();
                    }}
                    className="text-[11px] font-medium text-[var(--ink-muted)] hover:text-[var(--foreground)] cursor-pointer"
                  >
                    + Add
                  </button>
                </div>

                {grouped.company_rule.length === 0 ? (
                  <p className="text-[11.5px] text-[var(--ink-muted)]">
                    No company JD or policy docs yet — upload one or flip a tag.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {grouped.company_rule.map((doc) => (
                      <DocChip
                        key={doc.id}
                        record={doc}
                        group="company_rule"
                        isSelected={peekDocId === doc.id}
                        isCited={Boolean(citedIds?.has(doc.id))}
                        isSuperseded={Boolean(supersededIds?.has(doc.id))}
                        isHighlighted={hoveredDocId === doc.id}
                        isQuestionMatch={Boolean(questionMatchedIds?.has(doc.id))}
                        isQuestionDimmed={
                          hasQuestionMatches && !questionMatchedIds?.has(doc.id)
                        }
                        isJustAdded={
                          recentlyHighlighted?.kind === "added" &&
                          highlightIdsSet.has(doc.id)
                        }
                        isTwistAdded={Boolean(activeTwistDocIds?.has(doc.id))}
                        onSelect={() => handleChipSelect(doc, "company_rule")}
                        onRemove={() => {
                          if (peekDocId === doc.id) setPeekDocId(null);
                          onRemoveDoc(doc.id);
                        }}
                        onHoverChange={onHoverDoc}
                      />
                    ))}
                  </div>
                )}
              </SpotlightCard>

              {/* Row 3: Other / Noise (collapsible, only shown when non-empty) */}
              {grouped.other.length > 0 && (
                <div className="cw-glow overflow-hidden rounded-2xl border border-[var(--border-soft)] bg-[var(--surface-subtle)]/75">
                  <button
                    type="button"
                    aria-expanded={effectiveOtherOpen}
                    onClick={() => setOtherOpen((prev) => !prev)}
                    className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left transition-colors hover:bg-[var(--surface-muted)]/50 cursor-pointer"
                  >
                    <span className="flex items-center gap-1.5 text-[11.5px] font-medium text-[var(--ink-secondary)]">
                      <span className="h-1.5 w-1.5 rounded-full bg-[var(--ink-strikethrough)]" />
                      <span>Other / Noise</span>
                      <span className="tabular-nums text-[var(--ink-muted)]">
                        {grouped.other.length}
                      </span>
                      {otherMatchedCount > 0 && (
                        <span className="rounded-full bg-[var(--accent-soft)] px-1.5 py-0.5 text-[10px] font-semibold leading-none text-[var(--accent-text)]">
                          {otherMatchedCount} matched
                        </span>
                      )}
                    </span>
                    <ChevronDown
                      aria-hidden="true"
                      className={`h-3.5 w-3.5 text-[var(--ink-muted)] transition-transform duration-200 motion-reduce:transition-none ${
                        effectiveOtherOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  <div className="cw-accordion" data-open={effectiveOtherOpen}>
                    <div className="cw-accordion-inner">
                      <div className="flex flex-wrap gap-1.5 border-t border-[var(--border-soft)] p-3">
                        {grouped.other.map((doc) => (
                          <DocChip
                            key={doc.id}
                            record={doc}
                            group="other"
                            isSelected={peekDocId === doc.id}
                            isCited={Boolean(citedIds?.has(doc.id))}
                            isSuperseded={Boolean(supersededIds?.has(doc.id))}
                            isHighlighted={hoveredDocId === doc.id}
                            isQuestionMatch={Boolean(
                              questionMatchedIds?.has(doc.id)
                            )}
                            isQuestionDimmed={
                              hasQuestionMatches &&
                              !questionMatchedIds?.has(doc.id)
                            }
                            isJustAdded={
                              recentlyHighlighted?.kind === "added" &&
                              highlightIdsSet.has(doc.id)
                            }
                            isTwistAdded={Boolean(activeTwistDocIds?.has(doc.id))}
                            onSelect={() => handleChipSelect(doc, "other")}
                            onRemove={() => {
                              if (peekDocId === doc.id) setPeekDocId(null);
                              onRemoveDoc(doc.id);
                            }}
                            onHoverChange={onHoverDoc}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Inline peek / tag-editor card when any chip is clicked */}
              {peekDoc && (
                <SpotlightCard
                  as="article"
                  className="cw-animate-verdict rounded-2xl border border-[#FF4D2D]/40 bg-[var(--surface)] p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="text-[13.5px] font-semibold leading-snug text-[var(--foreground)]">
                        {peekDoc.title}
                      </h4>
                      <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                        {[
                          peekDoc.source,
                          peekDoc.category,
                          peekAuthority?.shortLabel,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                    <button
                      type="button"
                      aria-label="Close preview"
                      onClick={() => setPeekDocId(null)}
                      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {/* Quick tag flipper */}
                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 text-[11px] text-[var(--ink-muted)]">
                      <Tag className="h-3 w-3" />
                      Group:
                    </span>
                    {DOC_GROUP_ORDER.map((tag) => {
                      const active = peekGroup === tag;
                      return (
                        <button
                          key={tag}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            onChangeDocGroup(peekDoc.id, tag);
                            if (tag === "other") setOtherOpen(true);
                          }}
                          className={`cw-glow cw-glow-sm rounded-full border px-2 py-0.5 text-[10.5px] font-medium transition-colors cursor-pointer ${
                            active
                              ? "border-[#FF4D2D] bg-[var(--accent-soft)] text-[var(--accent-text)]"
                              : "border-[var(--border-hairline)] bg-[var(--background)] text-[var(--ink-secondary)] hover:border-[var(--foreground)]/30"
                          }`}
                        >
                          {DOC_GROUP_META[tag].shortLabel}
                        </button>
                      );
                    })}
                  </div>

                  {/* Doc text */}
                  {typeof peekDoc.text === "string" && peekDoc.text.trim() && (
                    <p className="cw-scroll mt-3 max-h-[160px] overflow-y-auto rounded-xl bg-[var(--surface-subtle)] px-3 py-2 text-[12px] leading-relaxed text-[var(--ink-body)] whitespace-pre-wrap">
                      {peekDoc.text.trim()}
                    </p>
                  )}

                  {/* Extra structured fields */}
                  {peekKeyFields.length > 0 && (
                    <div className="mt-2.5 grid grid-cols-1 gap-x-4 sm:grid-cols-2">
                      {peekKeyFields.map(([k, v]) => (
                        <div
                          key={k}
                          className="flex items-baseline justify-between gap-2 border-b border-[var(--border-subtle)] py-1 text-[11.5px]"
                        >
                          <span className="shrink-0 text-[10.5px] capitalize text-[var(--ink-muted)]">
                            {formatFieldLabel(k)}
                          </span>
                          <span
                            title={formatRecordValue(v)}
                            className={`truncate text-right ${
                              v === null
                                ? "italic text-amber-700 dark:text-amber-400"
                                : "font-medium text-[var(--ink-body)]"
                            }`}
                          >
                            {formatRecordValue(v)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </SpotlightCard>
              )}

              {/* Compact Add more docs box (populated state only; default cursor + hover glow) */}
              {documents.length > 0 && !peekDoc && (
                <SpotlightCard
                  as="div"
                  role="button"
                  tabIndex={0}
                  ariaLabel="Add more docs"
                  onClick={onOpenUploadModal}
                  onKeyDown={(e) => {
                    if (e.target !== e.currentTarget) return;
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onOpenUploadModal();
                    }
                  }}
                  onDragEnter={handleAddMoreDragEnter}
                  onDragOver={handleAddMoreDragOver}
                  onDragLeave={handleAddMoreDragLeave}
                  onDrop={handleAddMoreDrop}
                  className={`flex min-h-[168px] cursor-pointer flex-col items-center justify-center gap-2.5 rounded-2xl border border-dashed px-6 py-8 text-center transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D2D]/50 ${
                    isAddMoreDragOver
                      ? "border-[#FF4D2D] bg-[var(--accent-soft)]"
                      : "border-[var(--border-dashed)] bg-[var(--surface-subtle)] hover:border-[#EA580C]/60"
                  }`}
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] text-[var(--ink-muted)]">
                    <Upload aria-hidden="true" className="h-4 w-4" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-[13px] font-medium text-[var(--foreground)]">
                      Add more docs
                    </p>
                    <p className="text-[12px] text-[var(--ink-muted)]">
                      Click or drop .txt, .md, .json, or .csv to append
                    </p>
                  </div>
                </SpotlightCard>
              )}
            </div>
          )}
      </div>
    </section>
  );
}
