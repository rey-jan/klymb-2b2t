"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  ClipboardPaste,
  FilePlus2,
  FileText,
  Upload,
  X,
} from "lucide-react";
import {
  DOC_GROUP_META,
  ROLE_CHOICES,
  autoTagDocument,
  type DocGroupTag,
  type UploadRoleChoice,
} from "./docGrouping";
import type { DocumentRecord } from "./types";

export interface StagedUploadDoc {
  tempKey: string;
  record: DocumentRecord;
  roleOverride: DocGroupTag | null;
  fileName: string;
}

interface UploadModalProps {
  open: boolean;
  onClose: () => void;
  onCommit: (payload: {
    docs: { record: DocumentRecord; groupTag: DocGroupTag }[];
    suggestedQuestion?: string;
  }) => void;
  initialFiles?: File[] | null;
  onInitialFilesConsumed?: () => void;
}

const MAX_FILE_BYTES = 2 * 1024 * 1024;
const ACCEPTED_EXTENSIONS = [".txt", ".md", ".json", ".csv"];

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isSupportedFile(file: File): boolean {
  const lower = file.name.toLowerCase();
  if (ACCEPTED_EXTENSIONS.some((ext) => lower.endsWith(ext))) return true;
  if (
    file.type === "application/json" ||
    file.type === "text/plain" ||
    file.type === "text/markdown" ||
    file.type === "text/csv"
  ) {
    return true;
  }
  return false;
}

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      out.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function cleanBaseName(fileName: string): string {
  return fileName
    .replace(/\.(txt|md|json|csv)$/i, "")
    .replace(/[-_]+/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function parseCsvToDocs(fileName: string, content: string): DocumentRecord[] {
  const lines = content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) return [];
  const baseTitle = cleanBaseName(fileName) || fileName;

  if (lines.length === 1) {
    return [
      {
        id: "",
        title: baseTitle,
        category: "Uploaded CSV",
        source: fileName,
        text: lines[0],
      },
    ];
  }

  const headers = parseCsvLine(lines[0]).map((h, i) =>
    h ? h.toLowerCase().replace(/\s+/g, "_") : `col_${i + 1}`
  );
  const dataRows = lines.slice(1, 51);

  const docs: DocumentRecord[] = dataRows.map((rowLine, idx) => {
    const values = parseCsvLine(rowLine);
    const obj: Record<string, unknown> = {};
    headers.forEach((header, colIdx) => {
      const val = values[colIdx] ?? "";
      if (val !== "") {
        obj[header] = val;
      }
    });
    const textSummary = headers
      .map((h, colIdx) => (values[colIdx] ? `${h}: ${values[colIdx]}` : ""))
      .filter(Boolean)
      .join(", ");

    const rawId =
      typeof obj.id === "string" && obj.id.trim() ? obj.id.trim() : "";
    const inferredTitle =
      (typeof obj.title === "string" && obj.title.trim()) ||
      (typeof obj.name === "string" && obj.name.trim()
        ? `${obj.name.trim()} — ${baseTitle}`
        : "") ||
      `${baseTitle} (Row ${idx + 1})`;

    return {
      ...obj,
      id: rawId,
      title: inferredTitle,
      category:
        typeof obj.category === "string" && obj.category.trim()
          ? obj.category.trim()
          : "Uploaded CSV",
      source:
        typeof obj.source === "string" && obj.source.trim()
          ? obj.source.trim()
          : fileName,
      text:
        typeof obj.text === "string" && obj.text.trim()
          ? obj.text.trim()
          : textSummary,
    };
  });

  // If it's a big sheet of simple rows without distinct IDs/names, fold into one readable doc
  const hasDistinctEntities =
    headers.includes("id") ||
    headers.includes("name") ||
    headers.includes("title") ||
    headers.includes("student_id") ||
    headers.includes("company");

  if (!hasDistinctEntities && docs.length > 4) {
    return [
      {
        id: "",
        title: baseTitle,
        category: "Uploaded CSV",
        source: fileName,
        text: lines.slice(0, 51).join("\n"),
      },
    ];
  }

  return docs;
}

function parseSingleFile(
  fileName: string,
  content: string
): {
  records: DocumentRecord[];
  question?: string;
  error: string | null;
} {
  const lower = fileName.toLowerCase();
  const trimmed = content.trim();
  if (!trimmed) {
    return { records: [], error: `${fileName} is empty.` };
  }

  const baseTitle = cleanBaseName(fileName) || fileName;

  if (lower.endsWith(".csv")) {
    const records = parseCsvToDocs(fileName, trimmed);
    return records.length > 0
      ? { records, error: null }
      : { records: [], error: `No readable rows in ${fileName}.` };
  }

  const shouldTryJson =
    lower.endsWith(".json") ||
    trimmed.startsWith("[") ||
    trimmed.startsWith("{");

  if (shouldTryJson) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        const badIdx = parsed.findIndex((item) => !isPlainRecord(item));
        if (badIdx !== -1) {
          return {
            records: [],
            error: `${fileName}: item #${badIdx + 1} is not a JSON object.`,
          };
        }
        if (parsed.length === 0) {
          return { records: [], error: `${fileName} has an empty JSON list.` };
        }
        const records: DocumentRecord[] = parsed.map((item, idx) => ({
          ...item,
          id: typeof item.id === "string" ? item.id.trim() : "",
          title:
            typeof item.title === "string" && item.title.trim()
              ? item.title.trim()
              : `${baseTitle} #${idx + 1}`,
          category:
            typeof item.category === "string" && item.category.trim()
              ? item.category.trim()
              : "Uploaded Record",
          source:
            typeof item.source === "string" && item.source.trim()
              ? item.source.trim()
              : fileName,
        }));
        return { records, error: null };
      }

      if (isPlainRecord(parsed)) {
        if (Array.isArray(parsed.documents)) {
          const badIdx = parsed.documents.findIndex((item) => !isPlainRecord(item));
          if (badIdx !== -1) {
            return {
              records: [],
              error: `${fileName}: document #${badIdx + 1} is not an object.`,
            };
          }
          if (parsed.documents.length === 0) {
            return {
              records: [],
              error: `${fileName}: documents array is empty.`,
            };
          }
          const records: DocumentRecord[] = parsed.documents.map((item, idx) => ({
            ...item,
            id: typeof item.id === "string" ? item.id.trim() : "",
            title:
              typeof item.title === "string" && item.title.trim()
                ? item.title.trim()
                : `${baseTitle} #${idx + 1}`,
            category:
              typeof item.category === "string" && item.category.trim()
                ? item.category.trim()
                : "Uploaded Record",
            source:
              typeof item.source === "string" && item.source.trim()
                ? item.source.trim()
                : fileName,
          }));
          return {
            records,
            question:
              typeof parsed.question === "string" && parsed.question.trim()
                ? parsed.question.trim()
                : undefined,
            error: null,
          };
        }

        // Single JSON document object
        return {
          records: [
            {
              ...parsed,
              id: typeof parsed.id === "string" ? parsed.id.trim() : "",
              title:
                typeof parsed.title === "string" && parsed.title.trim()
                  ? parsed.title.trim()
                  : baseTitle,
              category:
                typeof parsed.category === "string" && parsed.category.trim()
                  ? parsed.category.trim()
                  : "Uploaded Record",
              source:
                typeof parsed.source === "string" && parsed.source.trim()
                  ? parsed.source.trim()
                  : fileName,
            },
          ],
          error: null,
        };
      }

      return {
        records: [],
        error: `${fileName}: JSON must be a list or an object with documents.`,
      };
    } catch (err) {
      if (lower.endsWith(".json")) {
        return {
          records: [],
          error:
            err instanceof Error
              ? `${fileName}: invalid JSON (${err.message})`
              : `${fileName}: invalid JSON`,
        };
      }
    }
  }

  // Plain .txt / .md — preserve one whole file as a single document by default
  // (so uploading 6 student/company files gives 6 clean chips instead of splitting paragraphs!)
  // If the file uses explicit `---` doc separators, split on those.
  const firstHeadingLine = trimmed
    .split(/\r?\n/)
    .map((l) => l.replace(/^#+\s*/, "").trim())
    .find(Boolean);

  const explicitSections = trimmed
    .split(/\r?\n\s*---{1,}\s*\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);

  const sections =
    explicitSections.length > 1 && explicitSections.every((s) => s.length > 24)
      ? explicitSections
      : [trimmed];

  const records: DocumentRecord[] = sections.map((section, idx) => {
    const lineTitle = section
      .split(/\r?\n/)
      .map((l) => l.replace(/^#+\s*/, "").trim())
      .find(Boolean);
    const title =
      sections.length === 1
        ? baseTitle ||
          (lineTitle && lineTitle.length <= 72 ? lineTitle : fileName)
        : lineTitle && lineTitle.length <= 72
        ? lineTitle
        : `${baseTitle} (${idx + 1})`;

    return {
      id: "",
      title: title || firstHeadingLine || fileName,
      category: lower.endsWith(".md") ? "Markdown Doc" : "Text Doc",
      source: fileName,
      text: section,
    };
  });

  return { records, error: null };
}

function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      resolve(typeof reader.result === "string" ? reader.result : "");
    reader.onerror = () => reject(new Error(`Could not read ${file.name}`));
    reader.readAsText(file);
  });
}

async function processUploadedFiles(
  fileList: FileList | File[],
  roleChoice: UploadRoleChoice,
  allocateKey: (fileName: string) => string
): Promise<{
  nextStaged: StagedUploadDoc[];
  nextErrors: string[];
  foundQuestion?: string;
}> {
  const files = Array.from(fileList);
  const nextErrors: string[] = [];
  const nextStaged: StagedUploadDoc[] = [];
  let foundQuestion: string | undefined;

  for (const file of files) {
    if (!isSupportedFile(file)) {
      nextErrors.push(
        `${file.name}: unsupported type (use .txt, .md, .json, or .csv).`
      );
      continue;
    }
    if (file.size === 0) {
      nextErrors.push(`${file.name}: file is empty.`);
      continue;
    }
    if (file.size > MAX_FILE_BYTES) {
      nextErrors.push(`${file.name}: exceeds 2 MB limit.`);
      continue;
    }

    try {
      const content = await readFileAsText(file);
      const parsed = parseSingleFile(file.name, content);
      if (parsed.error) {
        nextErrors.push(parsed.error);
        continue;
      }
      if (parsed.question && !foundQuestion) {
        foundQuestion = parsed.question;
      }
      for (const rec of parsed.records) {
        nextStaged.push({
          tempKey: allocateKey(file.name),
          record: rec,
          roleOverride: roleChoice === "auto" ? null : roleChoice,
          fileName: file.name,
        });
      }
    } catch (err) {
      nextErrors.push(
        err instanceof Error ? err.message : `Could not read ${file.name}.`
      );
    }
  }

  return { nextStaged, nextErrors, foundQuestion };
}

type ModalTab = "files" | "paste";

export function UploadModal({
  open,
  onClose,
  onCommit,
  initialFiles = null,
  onInitialFilesConsumed,
}: UploadModalProps) {
  const titleId = useId();
  const [tab, setTab] = useState<ModalTab>("files");
  const [roleChoice, setRoleChoice] = useState<UploadRoleChoice>("auto");
  const [staged, setStaged] = useState<StagedUploadDoc[]>([]);
  const [suggestedQuestion, setSuggestedQuestion] = useState<string | undefined>(
    undefined
  );
  const [isDragOver, setIsDragOver] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [pasteTitle, setPasteTitle] = useState("");
  const [pasteText, setPasteText] = useState("");

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dragDepthRef = useRef(0);
  const seqRef = useRef(0);
  const lastConsumedFilesRef = useRef<File[] | null>(null);

  useEffect(() => {
    if (!open || !initialFiles || initialFiles.length === 0) return;
    if (lastConsumedFilesRef.current === initialFiles) return;
    lastConsumedFilesRef.current = initialFiles;

    let cancelled = false;
    void processUploadedFiles(initialFiles, "auto", (fileName) => {
      seqRef.current += 1;
      return `stage-${seqRef.current}-${fileName}`;
    })
      .then(({ nextStaged, nextErrors, foundQuestion }) => {
        if (cancelled) return;
        setTab("files");
        setErrors(nextErrors);
        if (foundQuestion) {
          setSuggestedQuestion((prev) => prev ?? foundQuestion);
        }
        if (nextStaged.length > 0) {
          setStaged((prev) => [...prev, ...nextStaged]);
        }
      })
      .finally(() => {
        onInitialFilesConsumed?.();
      });

    return () => {
      cancelled = true;
    };
  }, [initialFiles, onInitialFilesConsumed, open]);

  useEffect(() => {
    if (!open) return;
    document.body.dataset.cwModalOpen = "1";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      delete document.body.dataset.cwModalOpen;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose, open]);

  useEffect(() => {
    if (!open) return;
    const clearDrag = () => {
      dragDepthRef.current = 0;
      setIsDragOver(false);
    };
    window.addEventListener("dragend", clearDrag);
    window.addEventListener("drop", clearDrag);
    window.addEventListener("blur", clearDrag);
    return () => {
      window.removeEventListener("dragend", clearDrag);
      window.removeEventListener("drop", clearDrag);
      window.removeEventListener("blur", clearDrag);
    };
  }, [open]);

  if (!open) return null;

  const resetDraft = () => {
    dragDepthRef.current = 0;
    setIsDragOver(false);
    setStaged([]);
    setSuggestedQuestion(undefined);
    setErrors([]);
    setPasteTitle("");
    setPasteText("");
    setRoleChoice("auto");
    setTab("files");
  };

  const handleClose = () => {
    resetDraft();
    onClose();
  };

  const ingestFiles = async (fileList: FileList | File[]) => {
    if (fileList.length === 0) return;
    const { nextStaged, nextErrors, foundQuestion } = await processUploadedFiles(
      fileList,
      roleChoice,
      (fileName) => {
        seqRef.current += 1;
        return `stage-${seqRef.current}-${fileName}`;
      }
    );

    setErrors(nextErrors);
    if (foundQuestion) {
      setSuggestedQuestion((prev) => prev ?? foundQuestion);
    }
    if (nextStaged.length > 0) {
      setStaged((prev) => [...prev, ...nextStaged]);
    }
  };

  const handleRoleChoiceClick = (choice: UploadRoleChoice) => {
    setRoleChoice(choice);
    // Update currently staged items when user explicitly picks a batch tag
    if (choice !== "auto") {
      setStaged((prev) => prev.map((item) => ({ ...item, roleOverride: choice })));
    } else {
      setStaged((prev) => prev.map((item) => ({ ...item, roleOverride: null })));
    }
  };

  const handleRemoveStaged = (tempKey: string) => {
    setStaged((prev) => prev.filter((item) => item.tempKey !== tempKey));
  };

  const handleAddToWorkspace = () => {
    if (tab === "paste") {
      const trimmed = pasteText.trim();
      if (!trimmed) {
        setErrors(["Paste some document text first."]);
        return;
      }
      const firstLine = trimmed
        .split(/\r?\n/)
        .map((l) => l.replace(/^#+\s*/, "").trim())
        .find(Boolean);
      const title =
        pasteTitle.trim() ||
        (firstLine && firstLine.length <= 64 ? firstLine : "Pasted Note");
      const rec: DocumentRecord = {
        id: "",
        title,
        category: "Pasted Doc",
        source: "Pasted text",
        text: trimmed,
      };
      const tag = roleChoice === "auto" ? autoTagDocument(rec) : roleChoice;
      onCommit({ docs: [{ record: rec, groupTag: tag }] });
      resetDraft();
      onClose();
      return;
    }

    if (staged.length === 0) return;

    onCommit({
      docs: staged.map((item) => ({
        record: item.record,
        groupTag: item.roleOverride ?? autoTagDocument(item.record),
      })),
      suggestedQuestion,
    });
    resetDraft();
    onClose();
  };

  const hasDraggedFiles = (e: React.DragEvent<HTMLElement>) =>
    Array.from(e.dataTransfer.types ?? []).includes("Files");

  const handleDragEnter = (e: React.DragEvent<HTMLElement>) => {
    if (!hasDraggedFiles(e)) return;
    e.preventDefault();
    dragDepthRef.current += 1;
    setIsDragOver(true);
  };

  const handleDragOver = (e: React.DragEvent<HTMLElement>) => {
    if (!hasDraggedFiles(e)) return;
    e.preventDefault();
    if (!isDragOver) setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLElement>) => {
    if (!hasDraggedFiles(e)) return;
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (
      dragDepthRef.current === 0 ||
      !e.currentTarget.contains(e.relatedTarget as Node | null)
    ) {
      dragDepthRef.current = 0;
      setIsDragOver(false);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLElement>) => {
    dragDepthRef.current = 0;
    setIsDragOver(false);
    if (!e.dataTransfer.files?.length) return;
    e.preventDefault();
    void ingestFiles(e.dataTransfer.files);
  };

  const canCommit =
    tab === "files" ? staged.length > 0 : pasteText.trim().length > 0;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      {/* Backdrop (opaque-scrim only — no backdrop-blur for smooth 60fps cursor) */}
      <div
        aria-hidden="true"
        onClick={handleClose}
        className="absolute inset-0 bg-black/40 dark:bg-black/75"
      />

      {/* Compact Modal Card (opaque surface, no full-shell repainting glow) */}
      <div className="cw-animate-verdict relative z-10 flex w-full max-w-[500px] flex-col gap-4 rounded-2xl border border-[var(--border-hairline)] bg-[var(--surface)] p-5 shadow-2xl sm:p-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id={titleId}
              className="text-[17px] font-semibold tracking-[-0.02em] text-[var(--foreground)]"
            >
              Add docs
            </h2>
            <p className="mt-0.5 text-[12.5px] text-[var(--ink-muted)]">
              Appends to your workspace — nothing gets overwritten.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close"
            className="cw-glow cw-glow-sm flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--border-hairline)] bg-[var(--background)] text-[var(--ink-muted)] transition-colors hover:border-[var(--foreground)]/30 hover:text-[var(--foreground)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div
          role="tablist"
          aria-label="Add document method"
          className="grid grid-cols-2 gap-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--background)] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === "files"}
            onClick={() => {
              setTab("files");
              setErrors([]);
            }}
            className={`cw-glow cw-glow-sm inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-medium transition-colors cursor-pointer ${
              tab === "files"
                ? "bg-[var(--surface)] text-[var(--foreground)] shadow-xs"
                : "text-[var(--ink-muted)] hover:text-[var(--foreground)]"
            }`}
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Upload files</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "paste"}
            onClick={() => {
              setTab("paste");
              setErrors([]);
            }}
            className={`cw-glow cw-glow-sm inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-[12.5px] font-medium transition-colors cursor-pointer ${
              tab === "paste"
                ? "bg-[var(--surface)] text-[var(--foreground)] shadow-xs"
                : "text-[var(--ink-muted)] hover:text-[var(--foreground)]"
            }`}
          >
            <ClipboardPaste className="h-3.5 w-3.5" />
            <span>Or paste text</span>
          </button>
        </div>

        {/* Optional role selector */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-0.5 text-[11.5px] font-medium text-[var(--ink-muted)]">
            Tag as:
          </span>
          {ROLE_CHOICES.map((opt) => {
            const active = roleChoice === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={active}
                onClick={() => handleRoleChoiceClick(opt.value)}
                className={`cw-glow cw-glow-sm rounded-full border px-2.5 py-1 text-[11.5px] font-medium transition-colors cursor-pointer ${
                  active
                    ? "border-[#FF4D2D] bg-[var(--accent-soft)] text-[var(--accent-text)]"
                    : "border-[var(--border-hairline)] bg-[var(--background)] text-[var(--ink-secondary)] hover:border-[var(--foreground)]/30 hover:text-[var(--foreground)]"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {tab === "files" ? (
          <div key="tab-panel-files" className="flex flex-col gap-3">
            {/* Multi-file input */}
            <input
              key="modal-file-input"
              ref={fileInputRef}
              type="file"
              multiple
              accept=".txt,.md,.json,.csv,text/plain,text/markdown,application/json,text/csv"
              className="sr-only"
              onChange={(e) => {
                if (e.target.files?.length) {
                  void ingestFiles(e.target.files);
                }
                e.target.value = "";
              }}
            />

            {/* Compact Dropzone */}
            <div
              onDragEnter={handleDragEnter}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`cw-glow flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-7 text-center transition-colors ${
                isDragOver
                  ? "border-[#FF4D2D] bg-[var(--accent-soft)]"
                  : "border-[var(--border-dashed)] bg-[var(--surface-subtle)] hover:border-[#EA580C]/60"
              }`}
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-hairline)] bg-[var(--surface)] text-[var(--accent-text)]">
                <FilePlus2 className="h-5 w-5" />
              </div>
              <p className="text-[13.5px] font-medium text-[var(--foreground)]">
                Drop files here
              </p>
              <p className="text-[11.5px] text-[var(--ink-muted)]">
                .txt, .md, .json, or .csv — select as many as you want
              </p>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="cw-glow cw-glow-sm mt-1 inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--surface)] px-3.5 py-1.5 text-[12px] font-semibold text-[var(--foreground)] transition-colors hover:border-[#FF4D2D]/60 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Browse files</span>
              </button>
            </div>

            {/* Staged docs preview */}
            {staged.length > 0 && (
              <div className="flex flex-col gap-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--background)]/70 p-2.5">
                <div className="flex items-center justify-between px-1 text-[11.5px]">
                  <span className="font-semibold text-[var(--foreground)]">
                    Ready to add: {staged.length}{" "}
                    {staged.length === 1 ? "doc" : "docs"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setStaged([])}
                    className="text-[11px] font-medium text-[var(--ink-muted)] hover:text-[var(--foreground)] cursor-pointer"
                  >
                    Clear list
                  </button>
                </div>

                <ul className="cw-scroll flex max-h-[140px] flex-col gap-1 overflow-y-auto pr-0.5">
                  {staged.map((item) => {
                    const effectiveTag =
                      item.roleOverride ?? autoTagDocument(item.record);
                    const meta = DOC_GROUP_META[effectiveTag];
                    return (
                      <li
                        key={item.tempKey}
                        className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-soft)] bg-[var(--surface)] px-2.5 py-1.5 text-[12px]"
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-2">
                          <FileText className="h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)]" />
                          <span className="truncate font-medium text-[var(--foreground)]">
                            {item.record.title}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-hairline)] bg-[var(--background)] px-2 py-0.5 text-[10px] font-medium text-[var(--ink-secondary)]">
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`}
                            />
                            {meta.shortLabel}
                          </span>
                          <button
                            type="button"
                            aria-label={`Remove ${item.record.title}`}
                            onClick={() => handleRemoveStaged(item.tempKey)}
                            className="flex h-5 w-5 items-center justify-center rounded-full text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] cursor-pointer"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        ) : (
          <div key="tab-panel-paste" className="flex flex-col gap-2.5">
            <input
              key="paste-title-input"
              type="text"
              value={pasteTitle ?? ""}
              onChange={(e) => setPasteTitle(e.target.value)}
              placeholder="Title (optional), e.g. Acme SDE Criteria"
              className="w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--background)] px-3 py-2 text-[13px] text-[var(--foreground)] placeholder:text-[var(--ink-subtle)] focus:border-[var(--foreground)] focus:bg-[var(--surface)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D2D]/40"
            />
            <textarea
              key="paste-body-input"
              rows={5}
              value={pasteText ?? ""}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder="Paste a resume, transcript snippet, job description, or policy email…"
              className="cw-scroll w-full resize-none rounded-xl border border-[var(--border-hairline)] bg-[var(--background)] px-3 py-2.5 text-[13px] leading-relaxed text-[var(--foreground)] placeholder:text-[var(--ink-subtle)] focus:border-[var(--foreground)] focus:bg-[var(--surface)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D2D]/40"
            />
          </div>
        )}

        {/* Errors */}
        {errors.length > 0 && (
          <div className="flex flex-col gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11.5px] text-rose-800 dark:border-rose-500/35 dark:bg-rose-950/45 dark:text-rose-200">
            {errors.slice(0, 3).map((err, i) => (
              <p key={i} className="flex items-start gap-1.5">
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{err}</span>
              </p>
            ))}
            {errors.length > 3 && (
              <p className="pl-5 text-[11px] opacity-80">
                +{errors.length - 3} more file notice(s)
              </p>
            )}
          </div>
        )}

        {/* Footer actions */}
        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={handleClose}
            className="cw-glow cw-glow-sm rounded-full border border-[var(--border-hairline)] bg-[var(--background)] px-4 py-2 text-[12.5px] font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--foreground)]/30 hover:text-[var(--foreground)] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!canCommit}
            onClick={handleAddToWorkspace}
            className="cw-glow cw-glow-inverse inline-flex items-center gap-1.5 rounded-full bg-[var(--inverse-bg)] px-4 py-2 text-[12.5px] font-semibold text-[var(--inverse-fg)] transition-colors hover:bg-[var(--accent-hover)] hover:text-white dark:hover:text-[#141210] disabled:cursor-not-allowed disabled:bg-[var(--border-hairline)] disabled:text-[var(--ink-disabled)] cursor-pointer"
          >
            <Check className="h-3.5 w-3.5" />
            <span>
              {tab === "paste"
                ? "Add to Workspace"
                : staged.length > 0
                ? `Add ${staged.length} ${staged.length === 1 ? "doc" : "docs"} to Workspace`
                : "Add to Workspace"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
