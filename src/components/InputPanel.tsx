"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ChevronDown,
  FileCode2,
  FileMinus2,
  LayoutGrid,
} from "lucide-react";
import {
  formatFieldLabel,
  formatRecordValue,
  inferDocumentAuthority,
} from "./authority";
import { smoothScrollContainerTo } from "./SmoothScroll";
import { SpotlightCard } from "./SpotlightCard";
import type { DocRole, DocumentRecord } from "./types";

export interface RecentlyHighlightedDocs {
  ids: string[];
  kind: "added" | "removed";
  token: number;
}

interface InputPanelProps {
  jsonText: string;
  onJsonTextChange: (val: string) => void;
  jsonError: string | null;
  documents: DocumentRecord[];
  removedDocs?: DocumentRecord[];
  activeTwistDocIds?: Set<string>;
  classificationById?: Map<string, DocRole>;
  citedIds?: Set<string>;
  supersededIds?: Set<string>;
  onFileLoaded?: (payload: {
    question?: string;
    jsonText: string;
    docCount: number;
    fileName: string;
  }) => void;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  uploadStatus: { kind: "ok" | "error"; message: string } | null;
  onUploadStatusChange: (
    status: { kind: "ok" | "error"; message: string } | null
  ) => void;
  recentlyHighlighted?: RecentlyHighlightedDocs | null;
  hoveredDocId: string | null;
  autoScrollDocId?: string | null;
  onHoverDoc: (id: string | null) => void;
}

const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB safety cap
const ALLOWED_UPLOAD_EXTENSIONS = [".json", ".txt"];

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isSupportedUploadFile(file: File): boolean {
  const lower = file.name.toLowerCase();
  if (ALLOWED_UPLOAD_EXTENSIONS.some((ext) => lower.endsWith(ext))) {
    return true;
  }
  const hasExtension = /\.[a-z0-9]+$/i.test(lower);
  if (!hasExtension && (file.type === "application/json" || file.type === "text/plain")) {
    return true;
  }
  return false;
}

function parseUploadedFileContent(
  fileName: string,
  content: string
): { question?: string; jsonText: string; docCount: number; error: string | null } {
  const lower = fileName.toLowerCase();
  const trimmed = content.trim();

  if (!trimmed) {
    return {
      jsonText: "",
      docCount: 0,
      error: "That file appears to be empty.",
    };
  }

  const shouldTryJson =
    lower.endsWith(".json") ||
    trimmed.startsWith("[") ||
    trimmed.startsWith("{");

  if (shouldTryJson) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        if (parsed.length === 0) {
          return {
            jsonText: "",
            docCount: 0,
            error: "That JSON file doesn't contain any records yet.",
          };
        }
        const badIndex = parsed.findIndex((item) => !isPlainRecord(item));
        if (badIndex !== -1) {
          return {
            jsonText: "",
            docCount: 0,
            error: `Item #${badIndex + 1} in that JSON list is not an object.`,
          };
        }
        return {
          jsonText: JSON.stringify(parsed, null, 2),
          docCount: parsed.length,
          error: null,
        };
      }
      if (isPlainRecord(parsed)) {
        if (Array.isArray(parsed.documents)) {
          if (parsed.documents.length === 0) {
            return {
              jsonText: "",
              docCount: 0,
              error: "That JSON file's documents list is empty.",
            };
          }
          const badIndex = parsed.documents.findIndex((item) => !isPlainRecord(item));
          if (badIndex !== -1) {
            return {
              jsonText: "",
              docCount: 0,
              error: `Document #${badIndex + 1} in that JSON file is not an object.`,
            };
          }
          return {
            question:
              typeof parsed.question === "string" && parsed.question.trim()
                ? parsed.question.trim()
                : undefined,
            jsonText: JSON.stringify(parsed.documents, null, 2),
            docCount: parsed.documents.length,
            error: null,
          };
        }
        return {
          jsonText: JSON.stringify([parsed], null, 2),
          docCount: 1,
          error: null,
        };
      }
      return {
        jsonText: "",
        docCount: 0,
        error: "JSON must be a list of documents or an object with a documents array.",
      };
    } catch (err) {
      if (lower.endsWith(".json")) {
        return {
          jsonText: "",
          docCount: 0,
          error:
            err instanceof Error
              ? `Could not read JSON: ${err.message}`
              : "Could not read JSON file.",
        };
      }
    }
  }

  // Plain-text fallback: split into chunks by separator lines or blank lines
  const rawChunks = trimmed
    .split(/\n\s*---+\s*\n|\n\s*\n+/)
    .map((chunk) => chunk.trim())
    .filter(Boolean);

  const chunks = rawChunks.length > 0 ? rawChunks : [trimmed];
  const docs: DocumentRecord[] = chunks.map((chunk, idx) => {
    const firstLine = chunk.split("\n")[0].trim();
    const title =
      firstLine.length > 0 && firstLine.length <= 72
        ? firstLine
        : `Note #${idx + 1}`;
    return {
      id: `DOC-${String(idx + 1).padStart(2, "0")}`,
      title,
      category: "Uploaded Note",
      source: fileName,
      text: chunk,
    };
  });

  return {
    jsonText: JSON.stringify(docs, null, 2),
    docCount: docs.length,
    error: null,
  };
}

type PoolViewMode = "cards" | "json";

function PoolDocumentCard({
  record,
  classifiedRole,
  isCited,
  isSuperseded,
  isHighlighted,
  isDimmedByHover,
  isJustAdded,
  isTwistAdded,
  onHoverChange,
}: {
  record: DocumentRecord;
  classifiedRole?: DocRole;
  isCited: boolean;
  isSuperseded: boolean;
  isHighlighted: boolean;
  isDimmedByHover: boolean;
  isJustAdded: boolean;
  isTwistAdded: boolean;
  onHoverChange: (id: string | null) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const authority = inferDocumentAuthority(record, classifiedRole, { isCited });

  const keyFields = useMemo(
    () =>
      Object.entries(record).filter(
        ([k]) => !["id", "title", "category", "source", "text"].includes(k)
      ),
    [record]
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
      className={`shrink-0 cursor-pointer rounded-xl border px-3.5 py-2.5 text-left transition-opacity duration-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D2D] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--background)] ${
        isHighlighted || isJustAdded
          ? "border-[#FF4D2D] bg-[var(--accent-soft)] opacity-100"
          : isDimmedByHover
          ? "border-[var(--border-soft)] bg-[var(--surface)] opacity-50"
          : isSuperseded
          ? "border-[var(--border-soft)] bg-[var(--surface)]/65 opacity-65"
          : isCited
          ? "border-[var(--foreground)]/20 bg-[var(--surface)] opacity-100"
          : "border-[var(--border-soft)] bg-[var(--surface)] opacity-100 hover:border-[var(--foreground)]/20"
      }`}
    >
      {/* Clean single-line row: Title + one simple tag + chevron (no visible DOC-XX) */}
      <div className="flex items-center justify-between gap-2.5">
        <h4
          className={`min-w-0 flex-1 truncate text-[13.5px] font-medium leading-snug tracking-[-0.01em] ${
            isSuperseded
              ? "text-[var(--ink-muted)] line-through decoration-[var(--ink-strikethrough)]"
              : "text-[var(--foreground)]"
          }`}
        >
          {record.title}
        </h4>

        <div className="flex shrink-0 items-center gap-2">
          {isJustAdded || isTwistAdded ? (
            <span className="cw-live-badge rounded-full bg-[#FF4D2D]/15 px-2 py-0.5 text-[10.5px] font-semibold text-[var(--accent-text)]">
              New
            </span>
          ) : (
            <span
              className={`inline-flex items-center gap-1.5 text-[11px] font-medium ${
                isSuperseded
                  ? "text-rose-700 line-through dark:text-rose-300"
                  : "text-[var(--ink-muted)]"
              }`}
            >
              {!isSuperseded && (
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 rounded-full ${authority.dotClass}`}
                />
              )}
              {isSuperseded ? "Replaced" : authority.shortLabel}
            </span>
          )}
          <ChevronDown
            aria-hidden="true"
            className={`h-3.5 w-3.5 text-[var(--ink-muted)] transition-transform duration-200 motion-reduce:transition-none ${
              expanded ? "rotate-180 text-[var(--foreground)]" : ""
            }`}
          />
        </div>
      </div>

      {/* Expandable plain-English details */}
      <div className="cw-accordion" data-open={expanded}>
        <div className="cw-accordion-inner">
          <div
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
            className="mt-2.5 cursor-text border-t border-[var(--border-soft)] pt-2.5"
          >
            {typeof record.text === "string" && record.text.trim().length > 0 && (
              <p className="mb-2.5 text-[12px] leading-relaxed text-[var(--ink-secondary)]">
                {record.text.trim()}
              </p>
            )}

            {keyFields.length > 0 && (
              <div className="grid grid-cols-1 gap-y-0 sm:grid-cols-2 sm:gap-x-4">
                {keyFields.map(([k, v]) => (
                  <div
                    key={k}
                    className="flex items-baseline justify-between gap-2 border-b border-[var(--border-subtle)] py-1.5 text-[11.5px]"
                  >
                    <span className="shrink-0 text-[11px] capitalize text-[var(--ink-muted)]">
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

            {(record.source || record.category) && (
              <p className="mt-2 text-[11px] text-[var(--ink-muted)]">
                {[record.source, record.category].filter(Boolean).join(" · ")}
              </p>
            )}
          </div>
        </div>
      </div>
    </SpotlightCard>
  );
}

export function InputPanel({
  jsonText,
  onJsonTextChange,
  jsonError,
  documents,
  removedDocs = [],
  activeTwistDocIds,
  classificationById,
  citedIds,
  supersededIds,
  onFileLoaded,
  fileInputRef,
  uploadStatus,
  onUploadStatusChange,
  recentlyHighlighted = null,
  hoveredDocId,
  autoScrollDocId = null,
  onHoverDoc,
}: InputPanelProps) {
  const [poolView, setPoolView] = useState<PoolViewMode>("cards");
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const poolScrollRef = useRef<HTMLDivElement | null>(null);
  const dragDepthRef = useRef(0);

  // Guarantee drag highlight never stays stuck if drag ends outside the window or is cancelled
  useEffect(() => {
    const clearDrag = () => {
      dragDepthRef.current = 0;
      setIsDraggingFile(false);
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

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    if (!isSupportedUploadFile(file)) {
      onUploadStatusChange({
        kind: "error",
        message: "Unsupported file type. Please upload a .json or .txt file.",
      });
      return;
    }
    if (file.size === 0) {
      onUploadStatusChange({
        kind: "error",
        message: "That file appears to be empty.",
      });
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      onUploadStatusChange({
        kind: "error",
        message: "File is too large (max 2 MB). Please upload a smaller .json or .txt file.",
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === "string" ? reader.result : "";
      const parsed = parseUploadedFileContent(file.name, content);
      if (parsed.error) {
        onUploadStatusChange({ kind: "error", message: parsed.error });
        return;
      }
      if (onFileLoaded) {
        onFileLoaded({
          question: parsed.question,
          jsonText: parsed.jsonText,
          docCount: parsed.docCount,
          fileName: file.name,
        });
      } else {
        onJsonTextChange(parsed.jsonText);
      }
      setPoolView("cards");
      onUploadStatusChange({
        kind: "ok",
        message: `Loaded ${parsed.docCount} ${
          parsed.docCount === 1 ? "record" : "records"
        } from ${file.name}.`,
      });
    };
    reader.onerror = () => {
      onUploadStatusChange({
        kind: "error",
        message: "Could not read that file. Please try another .json or .txt file.",
      });
    };
    reader.readAsText(file);
  };

  const hasDraggedFiles = (e: React.DragEvent<HTMLElement>) =>
    Array.from(e.dataTransfer.types ?? []).includes("Files");

  const handleDragEnter = (e: React.DragEvent<HTMLElement>) => {
    if (!hasDraggedFiles(e)) return;
    e.preventDefault();
    dragDepthRef.current += 1;
    setIsDraggingFile(true);
  };

  const handleDragOver = (e: React.DragEvent<HTMLElement>) => {
    if (!hasDraggedFiles(e)) return;
    e.preventDefault();
    if (!isDraggingFile) setIsDraggingFile(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLElement>) => {
    if (!hasDraggedFiles(e)) return;
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (
      dragDepthRef.current === 0 ||
      !e.currentTarget.contains(e.relatedTarget as Node | null)
    ) {
      dragDepthRef.current = 0;
      setIsDraggingFile(false);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLElement>) => {
    dragDepthRef.current = 0;
    setIsDraggingFile(false);
    if (!e.dataTransfer.files?.length) return;
    e.preventDefault();
    handleFile(e.dataTransfer.files[0]);
  };

  const highlightIdsSet = useMemo(
    () => new Set(recentlyHighlighted?.ids ?? []),
    [recentlyHighlighted]
  );

  // Smart auto-scroll when a twist adds/removes a card or a linked card is hovered in results
  const targetAutoScrollId =
    autoScrollDocId ?? recentlyHighlighted?.ids[0] ?? null;
  const targetAutoScrollToken = recentlyHighlighted?.token ?? 0;

  useEffect(() => {
    if (poolView !== "cards") return;
    if (!targetAutoScrollId && !recentlyHighlighted) return;

    const timer = window.setTimeout(() => {
      const container = poolScrollRef.current;
      if (!container) return;

      // When a twist updates the top of the list, always glide cleanly to the top so nothing clips
      if (
        recentlyHighlighted &&
        targetAutoScrollToken > 0 &&
        !autoScrollDocId &&
        (recentlyHighlighted.kind === "removed" ||
          recentlyHighlighted.ids.some((id) => id === "DOC-31" || id === "DOC-32"))
      ) {
        smoothScrollContainerTo(container, 0, { yieldToUser: true });
        return;
      }

      if (!targetAutoScrollId) return;

      const cards = container.querySelectorAll<HTMLElement>("[data-doc-id]");
      let targetCard: HTMLElement | null = null;
      for (const node of cards) {
        if (node.dataset.docId === targetAutoScrollId) {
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
      if (!isCompletelyOutOfView && !recentlyHighlighted) return;

      const offsetInsideContainer =
        cardRect.top - containerRect.top + container.scrollTop;
      const targetScrollTop =
        offsetInsideContainer - (container.clientHeight - cardRect.height) / 2;

      smoothScrollContainerTo(container, targetScrollTop, {
        yieldToUser: true,
      });
    }, 60);

    return () => window.clearTimeout(timer);
  }, [
    autoScrollDocId,
    recentlyHighlighted,
    targetAutoScrollId,
    targetAutoScrollToken,
    poolView,
  ]);

  const recordCount = documents.length;

  return (
    <section
      aria-labelledby="records-heading"
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`flex flex-col gap-3 rounded-2xl transition-colors ${
        isDraggingFile
          ? "bg-[var(--accent-soft)] outline-2 outline-dashed outline-[#FF4D2D] outline-offset-4"
          : ""
      }`}
    >
      {/* Hidden client-side file input triggered by the top toolbar Upload button */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,.txt,application/json,text/plain"
        aria-label="Upload a JSON or TXT document file"
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          handleFile(file);
        }}
      />

      {/* Minimal header row: Emails & Rules + count + quiet View JSON link */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <h3
            id="records-heading"
            className="text-[12.5px] font-semibold text-[var(--foreground)]"
          >
            Emails &amp; Rules
          </h3>
          {jsonError ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-medium text-rose-700 dark:border-rose-500/35 dark:bg-rose-950/60 dark:text-rose-300">
              <AlertCircle aria-hidden="true" className="h-3 w-3" />
              Invalid JSON
            </span>
          ) : (
            <span className="text-[12px] tabular-nums text-[var(--ink-muted)]">
              {recordCount}
              {removedDocs.length > 0 ? ` · ${removedDocs.length} removed` : ""}
            </span>
          )}
        </div>

        <button
          type="button"
          aria-pressed={poolView === "json"}
          onClick={() =>
            setPoolView((prev) => (prev === "cards" ? "json" : "cards"))
          }
          title={
            poolView === "cards"
              ? "Inspect or edit the raw JSON records"
              : "Switch back to readable cards"
          }
          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-[var(--ink-muted)] transition-colors hover:bg-[var(--background)] hover:text-[var(--foreground)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D2D] cursor-pointer"
        >
          {poolView === "cards" ? (
            <>
              <FileCode2 aria-hidden="true" className="h-3 w-3" />
              <span>View JSON</span>
            </>
          ) : (
            <>
              <LayoutGrid aria-hidden="true" className="h-3 w-3" />
              <span>Back to cards</span>
            </>
          )}
        </button>
      </div>

      {uploadStatus && (
        <p
          role="status"
          aria-live="polite"
          className={`rounded-xl border px-3 py-2 text-xs ${
            uploadStatus.kind === "error"
              ? "border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-500/35 dark:bg-rose-950/40 dark:text-rose-200"
              : "border-[var(--border-hairline)] bg-[var(--background)] text-[var(--ink-secondary)]"
          }`}
        >
          {uploadStatus.message}
        </p>
      )}

      {poolView === "cards" ? (
        <div className="flex flex-col gap-1.5">
          {jsonError ? (
            <div className="flex flex-col items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800 dark:border-rose-500/35 dark:bg-rose-950/40 dark:text-rose-200">
              <div className="flex items-center gap-2 font-semibold">
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                <span>Could not read records JSON</span>
              </div>
              <p className="font-mono text-[11px] text-rose-700 dark:text-rose-300">
                {jsonError}
              </p>
              <button
                type="button"
                onClick={() => setPoolView("json")}
                className="mt-1 rounded-full border border-rose-300 bg-white px-3 py-1 text-[11px] font-medium text-rose-800 transition hover:bg-rose-100 cursor-pointer dark:border-rose-500/40 dark:bg-rose-950/60 dark:text-rose-200 dark:hover:bg-rose-900/60"
              >
                Open JSON to fix
              </button>
            </div>
          ) : documents.length === 0 && removedDocs.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-dashed)] bg-[var(--surface-subtle)] px-4 py-8 text-center">
              <p className="text-xs font-medium text-[var(--ink-secondary)]">
                No emails or rules yet — pick a case above or drop a file here
              </p>
              <button
                type="button"
                onClick={() => setPoolView("json")}
                className="mt-2 text-xs font-semibold text-[var(--foreground)] underline decoration-[#FF4D2D] underline-offset-4 cursor-pointer"
              >
                Paste JSON records
              </button>
            </div>
          ) : (
            <div
              ref={poolScrollRef}
              data-smooth-scroll
              data-hover-zone="pool"
              className="cw-scroll flex max-h-[430px] flex-col gap-1.5 overflow-y-auto overscroll-contain pr-1"
            >
              {(() => {
                const seenIds = new Map<string, number>();
                return removedDocs.map((doc) => {
                  const count = (seenIds.get(doc.id) ?? 0) + 1;
                  seenIds.set(doc.id, count);
                  const reactKey =
                    count === 1 ? `removed-${doc.id}` : `removed-${doc.id}__${count}`;
                  const isJustRemoved =
                    recentlyHighlighted?.kind === "removed" &&
                    highlightIdsSet.has(doc.id);
                  return (
                    <div
                      key={reactKey}
                      data-doc-id={doc.id}
                      className={`flex shrink-0 items-center justify-between gap-2.5 rounded-xl border border-dashed px-3.5 py-2.5 text-left transition-colors ${
                        isJustRemoved
                          ? "border-amber-500 bg-amber-50/80 dark:border-amber-400/70 dark:bg-amber-950/35"
                          : "border-amber-400/50 bg-[var(--surface-subtle)]/70 opacity-80 dark:border-amber-500/30"
                      }`}
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-2">
                        <FileMinus2
                          aria-hidden="true"
                          className="h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-amber-400"
                        />
                        <span className="truncate text-[13px] text-[var(--ink-muted)] line-through decoration-amber-600/60">
                          {doc.title}
                        </span>
                      </div>
                      <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10.5px] font-semibold text-amber-900 dark:bg-amber-950/80 dark:text-amber-300">
                        Removed
                      </span>
                    </div>
                  );
                });
              })()}

              {(() => {
                const seenIds = new Map<string, number>();
                return documents.map((doc) => {
                  const count = (seenIds.get(doc.id) ?? 0) + 1;
                  seenIds.set(doc.id, count);
                  const reactKey = count === 1 ? doc.id : `${doc.id}__${count}`;
                  const isJustAdded =
                    recentlyHighlighted?.kind === "added" &&
                    highlightIdsSet.has(doc.id);
                  const isTwistAdded = Boolean(activeTwistDocIds?.has(doc.id));
                  return (
                    <PoolDocumentCard
                      key={reactKey}
                      record={doc}
                      classifiedRole={classificationById?.get(doc.id)}
                      isCited={Boolean(citedIds?.has(doc.id))}
                      isSuperseded={Boolean(supersededIds?.has(doc.id))}
                      isHighlighted={hoveredDocId === doc.id}
                      isDimmedByHover={
                        hoveredDocId !== null && hoveredDocId !== doc.id
                      }
                      isJustAdded={isJustAdded}
                      isTwistAdded={isTwistAdded}
                      onHoverChange={onHoverDoc}
                    />
                  );
                });
              })()}
            </div>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-1.5">
          <label htmlFor="json-documents" className="sr-only">
            Documents JSON
          </label>
          <textarea
            id="json-documents"
            data-smooth-scroll
            rows={14}
            spellCheck={false}
            value={jsonText}
            onChange={(e) => onJsonTextChange(e.target.value)}
            placeholder='[ { "id": "DOC-01", "title": "Academic Transcript", "cgpa": 8.5 } ]'
            className={`cw-scroll w-full resize-y overscroll-contain rounded-xl border bg-[var(--surface-subtle)] px-3.5 py-3 font-mono text-xs leading-relaxed text-[var(--foreground)] placeholder:text-[var(--ink-subtle)] transition-colors focus:bg-[var(--surface)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D2D]/40 ${
              jsonError
                ? "border-rose-400 focus:border-rose-600 dark:border-rose-500/70 dark:focus:border-rose-400"
                : "border-[var(--border-hairline)] focus:border-[var(--foreground)]"
            }`}
          />
          {jsonError && (
            <p className="flex items-start gap-1.5 text-xs text-rose-700 dark:text-rose-400">
              <AlertCircle
                aria-hidden="true"
                className="mt-0.5 h-3.5 w-3.5 shrink-0"
              />
              <span>{jsonError}</span>
            </p>
          )}
        </div>
      )}
    </section>
  );
}
