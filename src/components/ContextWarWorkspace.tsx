"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  FileMinus2,
  FilePlus2,
  Loader2,
  Play,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { CursorGlowTracker } from "./CursorGlowTracker";
import { CustomCursor } from "./CustomCursor";
import { HeroSection } from "./HeroSection";
import { HowItWorksSection } from "./HowItWorksSection";
import { InputPanel, type RecentlyHighlightedDocs } from "./InputPanel";
import { MagneticButton } from "./MagneticButton";
import { PullCordToggle } from "./PullCordToggle";
import { ResultsPanel, type ResultsViewMode } from "./ResultsPanel";
import { ScrollProgressBar } from "./ScrollProgressBar";
import { ScrollReveal } from "./ScrollReveal";
import { SmoothScroll, smoothScrollTo } from "./SmoothScroll";
import { UploadModal } from "./UploadModal";
import type { JointCheckInfo } from "./VerdictBanner";
import {
  allocateUniqueIds,
  matchDocsInQuestion,
  type DocGroupTag,
} from "./docGrouping";
import { SAMPLE_CASES, runMockAnalysis } from "./mockData";
import {
  DEFAULT_TWIST_STATE,
  TWIST_DOC_IDS,
  TWIST_OPTIONS,
  applyTwistsToDocuments,
  hasActiveTwists,
  type TwistKey,
  type TwistState,
} from "./twists";
import {
  clearWorkspaceState,
  loadWorkspaceState,
  saveWorkspaceState,
} from "./workspaceStorage";
import type {
  AnalysisResult,
  BackendAnalyzeResponse,
  CitedProof,
  DocRole,
  DocumentRecord,
  SampleCase,
  VerdictType,
} from "./types";

const CLIENT_TIMEOUT_MS = 35_000;

const VERDICT_HEADLINES: Record<VerdictType, string> = {
  eligible: "Eligible for Placement Drive",
  ineligible: "Ineligible for Placement Drive",
  insufficient_info: "Needs More Info to Verify",
};

const TWIST_ICON: Record<TwistKey, React.ComponentType<{ className?: string }>> = {
  lateCorrection: FilePlus2,
  conflictingUpdate: AlertTriangle,
  missingRecord: FileMinus2,
  extraClutter: Sparkles,
};

const VALID_VERDICTS = new Set<VerdictType>([
  "eligible",
  "ineligible",
  "insufficient_info",
]);

const VALID_ROLES = new Set<DocRole>([
  "official_policy",
  "correction",
  "student_record",
  "draft",
  "noise",
]);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseDocumentsJson(raw: string): {
  documents: DocumentRecord[];
  error: string | null;
} {
  if (!raw.trim()) {
    return { documents: [], error: null };
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return {
        documents: [],
        error: "JSON must be an array of document objects ([ ... ]).",
      };
    }

    const usedIds = new Set<string>();
    for (const item of parsed) {
      if (isPlainObject(item) && typeof item.id === "string" && item.id.trim()) {
        usedIds.add(item.id.trim());
      }
    }

    let nextGenerated = 1;
    const allocateFallbackId = () => {
      while (true) {
        const candidate = `DOC-${String(nextGenerated++).padStart(2, "0")}`;
        if (!usedIds.has(candidate)) {
          usedIds.add(candidate);
          return candidate;
        }
      }
    };

    const documents: DocumentRecord[] = parsed.map((item, idx) => {
      if (!isPlainObject(item)) {
        throw new Error(`Item at index ${idx} is not a JSON object.`);
      }
      const rawId =
        typeof item.id === "string" && item.id.trim() ? item.id.trim() : null;
      return {
        ...item,
        id: rawId ?? allocateFallbackId(),
        title:
          typeof item.title === "string" && item.title.trim()
            ? item.title
            : `Document #${idx + 1}`,
        category:
          typeof item.category === "string" && item.category.trim()
            ? item.category
            : "Record",
      };
    });

    return { documents, error: null };
  } catch (err) {
    return {
      documents: [],
      error: err instanceof Error ? err.message : "Invalid JSON syntax.",
    };
  }
}

function safeStringify(value: unknown): string {
  try {
    return JSON.stringify(value) ?? "null";
  } catch {
    return String(value);
  }
}

function buildDocumentText(doc: DocumentRecord): string {
  if (typeof doc.text === "string" && doc.text.trim().length > 0) {
    return doc.text.trim();
  }

  const headerParts = [
    doc.title,
    doc.category ? `(${doc.category})` : "",
    doc.source ? `[Source: ${doc.source}]` : "",
  ]
    .filter(Boolean)
    .join(" ");

  const extraPairs = Object.entries(doc)
    .filter(([k]) => !["id", "title", "category", "source", "text"].includes(k))
    .map(
      ([k, v]) => `${k}: ${Array.isArray(v) ? v.join(", ") : safeStringify(v)}`
    );

  return extraPairs.length > 0
    ? `${headerParts}. ${extraPairs.join("; ")}`
    : headerParts || `Document ${doc.id}`;
}

function parseBackendAnalyzeResponse(raw: unknown): BackendAnalyzeResponse | null {
  if (!isPlainObject(raw)) return null;
  const decision = raw.decision;
  if (typeof decision !== "string" || !VALID_VERDICTS.has(decision as VerdictType)) {
    return null;
  }

  const evidence = Array.isArray(raw.evidence)
    ? raw.evidence.filter((item): item is string => typeof item === "string")
    : [];

  const explanation =
    typeof raw.explanation === "string" ? raw.explanation : "";

  const superseded_ids = Array.isArray(raw.superseded_ids)
    ? raw.superseded_ids.filter((item): item is string => typeof item === "string")
    : [];

  const doc_classifications = Array.isArray(raw.doc_classifications)
    ? raw.doc_classifications
        .filter(isPlainObject)
        .filter(
          (item): item is { id: string; role: DocRole; reason?: unknown } =>
            typeof item.id === "string" &&
            typeof item.role === "string" &&
            VALID_ROLES.has(item.role as DocRole)
        )
        .map((item) => ({
          id: item.id,
          role: item.role,
          reason: typeof item.reason === "string" ? item.reason : "",
        }))
    : [];

  return {
    decision: decision as VerdictType,
    evidence,
    explanation,
    superseded_ids,
    doc_classifications,
    ...(typeof raw.model_used === "string" ? { model_used: raw.model_used } : {}),
  };
}

function mapApiResponseToResult(
  data: BackendAnalyzeResponse,
  documents: DocumentRecord[],
  analyzedAt: string
): AnalysisResult {
  const byId = new Map(documents.map((d) => [d.id, d]));
  const classificationMap = new Map(
    (data.doc_classifications ?? []).map((c) => [c.id, c])
  );

  const rawEvidenceIds = Array.isArray(data.evidence)
    ? data.evidence.slice(0, 5)
    : [];
  const citedSet = new Set<string>();
  const evidenceIds: string[] = [];
  const citedProofs: CitedProof[] = [];

  for (const id of rawEvidenceIds) {
    if (citedSet.has(id)) continue;
    const rec = byId.get(id);
    if (!rec) continue;
    citedSet.add(id);
    evidenceIds.push(id);
    const cls = classificationMap.get(id);
    citedProofs.push({
      record: rec,
      reason: cls?.reason ?? "Used as key proof for this verdict.",
      matchedFields: [],
      role: cls?.role,
    });
  }

  return {
    verdict: data.decision,
    headline: VERDICT_HEADLINES[data.decision],
    summary: data.explanation || "Analysis completed.",
    evidenceIds,
    supersededIds: data.superseded_ids ?? [],
    docClassifications: data.doc_classifications ?? [],
    citedProofs,
    filteredRecords: documents.filter((d) => !citedSet.has(d.id)),
    totalRecords: documents.length,
    analyzedAt,
    sourceMode: "api",
    isMockFallback: false,
    modelUsed: data.model_used,
  };
}

export function ContextWarWorkspace() {
  // Start clean and empty on initial load
  const [activeSampleId, setActiveSampleId] = useState<VerdictType | null>(null);
  const [baseDocuments, setBaseDocuments] = useState<DocumentRecord[]>([]);
  const [twists, setTwists] = useState<TwistState>(DEFAULT_TWIST_STATE);
  const [question, setQuestion] = useState<string>("");
  const [jsonText, setJsonText] = useState<string>("[]");
  const [isCustomJson, setIsCustomJson] = useState<boolean>(false);
  const [manualGroupTags, setManualGroupTags] = useState<
    Record<string, DocGroupTag>
  >({});

  const [uploadModalOpen, setUploadModalOpen] = useState<boolean>(false);
  const [pendingUploadFiles, setPendingUploadFiles] = useState<File[] | null>(
    null
  );
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [jointCheck, setJointCheck] = useState<JointCheckInfo | null>(null);
  const [hasPendingChanges, setHasPendingChanges] = useState<boolean>(false);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [recentlyHighlighted, setRecentlyHighlighted] =
    useState<RecentlyHighlightedDocs | null>(null);
  const [uploadStatus, setUploadStatus] = useState<{
    kind: "ok" | "error";
    message: string;
  } | null>(null);
  const [hoverState, setHoverState] = useState<{
    docId: string;
    source: "pool" | "results";
  } | null>(null);
  const [focusedDocId, setFocusedDocId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ResultsViewMode>("visual");

  const highlightTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const saveTimerRef = useRef<number | null>(null);
  const quotaWarnedRef = useRef<boolean>(false);
  const questionInputRef = useRef<HTMLTextAreaElement | null>(null);
  const [hasHydrated, setHasHydrated] = useState<boolean>(false);
  const updateTokenRef = useRef<number>(1);
  const requestIdRef = useRef<number>(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const isAnalyzingRef = useRef<boolean>(false);
  const twistsRef = useRef<TwistState>(DEFAULT_TWIST_STATE);
  const baseDocsRef = useRef<DocumentRecord[]>([]);
  const activeSampleIdRef = useRef<VerdictType | null>(null);

  const hoverStateRef = useRef<{
    docId: string;
    source: "pool" | "results";
  } | null>(null);
  const cursorRef = useRef<{ x: number; y: number; active: boolean }>({
    x: -1,
    y: -1,
    active: false,
  });

  const applyHoverState = useCallback(
    (next: { docId: string; source: "pool" | "results" } | null) => {
      const prev = hoverStateRef.current;
      if (prev?.docId === next?.docId && prev?.source === next?.source) {
        return;
      }
      hoverStateRef.current = next;
      setHoverState(next);
    },
    []
  );

  const hoveredDocId = hoverState?.docId ?? null;

  const handleHoverFromPool = useCallback(
    (docId: string | null) => {
      applyHoverState(docId ? { docId, source: "pool" } : null);
    },
    [applyHoverState]
  );

  const handleHoverFromResults = useCallback(
    (docId: string | null) => {
      applyHoverState(docId ? { docId, source: "results" } : null);
    },
    [applyHoverState]
  );

  // Sync hover-linked highlight to the card actually under the stationary cursor while scrolling
  useEffect(() => {
    let rafId = 0;

    const syncHoverAtCursor = () => {
      rafId = 0;
      const cursor = cursorRef.current;
      if (!cursor.active) return;

      const hit = document.elementFromPoint(cursor.x, cursor.y);
      if (!(hit instanceof Element)) {
        applyHoverState(null);
        return;
      }

      const card = hit.closest<HTMLElement>("[data-doc-id]");
      const zoneEl = card?.closest<HTMLElement>("[data-hover-zone]");
      const docId = card?.dataset.docId;
      const zone = zoneEl?.dataset.hoverZone;

      if (docId && (zone === "pool" || zone === "results")) {
        applyHoverState({ docId, source: zone });
      } else {
        applyHoverState(null);
      }
    };

    const scheduleSync = () => {
      if (!cursorRef.current.active || rafId) return;
      rafId = window.requestAnimationFrame(syncHoverAtCursor);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      cursorRef.current.x = e.clientX;
      cursorRef.current.y = e.clientY;
      cursorRef.current.active = true;
    };

    const onMouseLeave = () => {
      cursorRef.current.active = false;
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      applyHoverState(null);
    };

    window.addEventListener("pointermove", onPointerMove, {
      passive: true,
      capture: true,
    });
    document.addEventListener("mouseleave", onMouseLeave);
    window.addEventListener("scroll", scheduleSync, { passive: true });

    return () => {
      window.removeEventListener("pointermove", onPointerMove, {
        capture: true,
      });
      document.removeEventListener("mouseleave", onMouseLeave);
      window.removeEventListener("scroll", scheduleSync);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [applyHoverState]);

  const { documents, error: jsonError } = useMemo(
    () => parseDocumentsJson(jsonText),
    [jsonText]
  );

  // Visual highlighting & multi-entity detection ONLY — Check Answer always sends all `documents`.
  const questionMatch = useMemo(
    () => matchDocsInQuestion(question, documents, manualGroupTags),
    [documents, manualGroupTags, question]
  );

  const twistsEnabled = Boolean(activeSampleId && !isCustomJson);

  const removedDocs = useMemo(() => {
    if (!twistsEnabled) return [];
    return applyTwistsToDocuments(baseDocuments, twists, activeSampleId)
      .removedDocs;
  }, [activeSampleId, baseDocuments, twists, twistsEnabled]);

  const activeTwistDocIds = useMemo(() => {
    const ids = new Set<string>();
    if (!twistsEnabled) return ids;
    if (twists.lateCorrection) ids.add(TWIST_DOC_IDS.lateCorrection);
    if (twists.conflictingUpdate) ids.add(TWIST_DOC_IDS.conflictingUpdate);
    if (twists.extraClutter) {
      for (const id of TWIST_DOC_IDS.clutter) ids.add(id);
    }
    return ids;
  }, [twists, twistsEnabled]);

  const classificationById = useMemo(() => {
    const map = new Map<string, DocRole>();
    if (result?.docClassifications) {
      for (const item of result.docClassifications) {
        map.set(item.id, item.role);
      }
    }
    return map;
  }, [result]);

  const citedIds = useMemo(
    () => new Set(result?.evidenceIds ?? []),
    [result]
  );

  const supersededIds = useMemo(
    () => new Set(result?.supersededIds ?? []),
    [result]
  );

  const cancelInFlightAnalysis = useCallback(() => {
    requestIdRef.current += 1;
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    if (isAnalyzingRef.current) {
      isAnalyzingRef.current = false;
      setIsAnalyzing(false);
    }
  }, []);

  const showToast = useCallback((kind: "ok" | "error", message: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setUploadStatus({ kind, message });
    if (kind === "ok") {
      toastTimerRef.current = window.setTimeout(() => {
        setUploadStatus(null);
        toastTimerRef.current = null;
      }, 3600);
    }
  }, []);

  const analyzeViaApi = useCallback(
    async (
      caseId: string,
      q: string,
      docs: DocumentRecord[],
      jointInfo: JointCheckInfo | null
    ) => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      const controller = new AbortController();
      abortControllerRef.current = controller;
      const requestId = ++requestIdRef.current;
      isAnalyzingRef.current = true;
      setIsAnalyzing(true);
      setAnalysisError(null);
      setJointCheck(jointInfo);

      let timedOut = false;
      const timeoutId = window.setTimeout(() => {
        if (requestId === requestIdRef.current) {
          timedOut = true;
          controller.abort();
        }
      }, CLIENT_TIMEOUT_MS);

      const timestamp = new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      });

      try {
        const payload = {
          case_id: caseId,
          question: q.trim(),
          documents: docs.map((doc) => ({
            ...doc,
            id: doc.id,
            text: buildDocumentText(doc),
          })),
        };

        const res = await fetch("/api/context-war/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });

        if (requestId !== requestIdRef.current || controller.signal.aborted) {
          return;
        }

        if (!res.ok) {
          const errBody = (await res.json().catch(() => null)) as {
            error?: string;
          } | null;
          throw new Error(errBody?.error || `HTTP ${res.status}`);
        }

        const rawData: unknown = await res.json().catch(() => {
          throw new Error("Received an unreadable response from the server.");
        });

        if (requestId !== requestIdRef.current || controller.signal.aborted) {
          return;
        }

        const data = parseBackendAnalyzeResponse(rawData);
        if (!data) {
          throw new Error("Received an unexpected response format from the server.");
        }

        setResult(mapApiResponseToResult(data, docs, timestamp));
      } catch (err) {
        if (requestId !== requestIdRef.current) {
          return;
        }
        if (timedOut) {
          setAnalysisError(
            "This check took longer than 35 seconds and was stopped so it wouldn't hang. Please try again."
          );
          return;
        }
        if (
          controller.signal.aborted ||
          (err instanceof DOMException && err.name === "AbortError")
        ) {
          return;
        }
        const fallback = runMockAnalysis(q, docs, timestamp);
        setResult({
          ...fallback,
          sourceMode: "mock",
          isMockFallback: true,
          fallbackReason:
            err instanceof Error ? err.message : "Failed to reach backend",
        });
      } finally {
        window.clearTimeout(timeoutId);
        if (requestId === requestIdRef.current) {
          abortControllerRef.current = null;
          isAnalyzingRef.current = false;
          setIsAnalyzing(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    return () => {
      requestIdRef.current += 1;
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }
      isAnalyzingRef.current = false;
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, []);

  // Hydration-safe silent restore from localStorage after mount
  useEffect(() => {
    const saved = loadWorkspaceState();
    if (saved) {
      activeSampleIdRef.current = saved.activeSampleId;
      baseDocsRef.current = saved.baseDocuments;
      twistsRef.current = saved.twists;

      // eslint-disable-next-line react-hooks/set-state-in-effect
      setActiveSampleId(saved.activeSampleId);
      setBaseDocuments(saved.baseDocuments);
      setTwists(saved.twists);
      setIsCustomJson(saved.isCustomJson);
      setManualGroupTags(saved.manualGroupTags);
      setQuestion(saved.question);
      setJsonText(JSON.stringify(saved.documents, null, 2));
      setResult(saved.result);
      setJointCheck(saved.jointCheck);
      setHasPendingChanges(saved.hasPendingChanges);
    }
    setHasHydrated(true);
  }, []);

  // Debounced localStorage save (never runs before initial restore finishes)
  useEffect(() => {
    if (!hasHydrated) return;

    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }

    // Never overwrite last valid save while user is mid-edit with invalid JSON
    if (jsonError) return;

    if (documents.length === 0 && !question.trim() && !result) {
      clearWorkspaceState();
      return;
    }

    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      const outcome = saveWorkspaceState({
        documents,
        baseDocuments,
        manualGroupTags,
        question,
        activeSampleId,
        twists,
        isCustomJson,
        result,
        jointCheck,
        hasPendingChanges,
      });
      if (!outcome.ok && outcome.quotaExceeded && !quotaWarnedRef.current) {
        quotaWarnedRef.current = true;
        showToast(
          "error",
          "Could not save locally — browser storage is full."
        );
      }
    }, 250);

    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
    };
  }, [
    activeSampleId,
    baseDocuments,
    documents,
    hasHydrated,
    hasPendingChanges,
    isCustomJson,
    jointCheck,
    jsonError,
    manualGroupTags,
    question,
    result,
    showToast,
    twists,
  ]);

  const clearHighlight = useCallback(() => {
    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
      highlightTimerRef.current = null;
    }
    setRecentlyHighlighted(null);
  }, []);

  const flashHighlight = useCallback(
    (ids: string[], kind: "added" | "removed") => {
      if (ids.length === 0) return;
      const token = updateTokenRef.current++;
      setRecentlyHighlighted({ ids, kind, token });
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
      highlightTimerRef.current = window.setTimeout(() => {
        setRecentlyHighlighted(null);
        highlightTimerRef.current = null;
      }, 2200);
    },
    []
  );

  const handleToggleTwist = useCallback(
    (key: TwistKey) => {
      if (!activeSampleIdRef.current || isCustomJson) return;
      cancelInFlightAnalysis();

      const nextValue = !twistsRef.current[key];
      const nextTwists: TwistState = { ...twistsRef.current, [key]: nextValue };
      twistsRef.current = nextTwists;
      setTwists(nextTwists);

      const applied = applyTwistsToDocuments(
        baseDocsRef.current,
        nextTwists,
        activeSampleIdRef.current
      );
      setJsonText(JSON.stringify(applied.documents, null, 2));
      setHasPendingChanges(true);
      applyHoverState(null);

      if (nextValue) {
        if (key === "missingRecord" && applied.removedDocs.length > 0) {
          flashHighlight(
            applied.removedDocs.map((d) => d.id),
            "removed"
          );
        } else if (key === "lateCorrection") {
          flashHighlight([TWIST_DOC_IDS.lateCorrection], "added");
        } else if (key === "conflictingUpdate") {
          flashHighlight([TWIST_DOC_IDS.conflictingUpdate], "added");
        } else if (key === "extraClutter") {
          flashHighlight([...TWIST_DOC_IDS.clutter], "added");
        }
      } else {
        clearHighlight();
      }
    },
    [
      applyHoverState,
      cancelInFlightAnalysis,
      clearHighlight,
      flashHighlight,
      isCustomJson,
    ]
  );

  const handleSelectSample = useCallback(
    (sample: SampleCase) => {
      cancelInFlightAnalysis();
      activeSampleIdRef.current = sample.id;
      baseDocsRef.current = sample.documents;
      twistsRef.current = DEFAULT_TWIST_STATE;

      setActiveSampleId(sample.id);
      setBaseDocuments(sample.documents);
      setTwists(DEFAULT_TWIST_STATE);
      setIsCustomJson(false);
      setManualGroupTags({});
      setQuestion(sample.question);
      setJsonText(JSON.stringify(sample.documents, null, 2));
      setUploadStatus(null);
      setResult(null);
      setAnalysisError(null);
      setJointCheck(null);
      setViewMode("visual");
      setHasPendingChanges(true);
      clearHighlight();
      applyHoverState(null);
    },
    [applyHoverState, cancelInFlightAnalysis, clearHighlight]
  );

  const handleResetAll = useCallback(() => {
    cancelInFlightAnalysis();
    activeSampleIdRef.current = null;
    baseDocsRef.current = [];
    twistsRef.current = DEFAULT_TWIST_STATE;

    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    quotaWarnedRef.current = false;
    clearWorkspaceState();
    questionInputRef.current?.blur();

    setActiveSampleId(null);
    setBaseDocuments([]);
    setTwists(DEFAULT_TWIST_STATE);
    setIsCustomJson(false);
    setManualGroupTags({});
    setQuestion("");
    setJsonText("[]");
    setUploadStatus(null);
    setResult(null);
    setAnalysisError(null);
    setJointCheck(null);
    setViewMode("visual");
    setHasPendingChanges(false);
    setFocusedDocId(null);
    clearHighlight();
    applyHoverState(null);
  }, [applyHoverState, cancelInFlightAnalysis, clearHighlight]);

  // True multi-file append with unique deduplicated IDs
  const handleUploadCommit = useCallback(
    (payload: {
      docs: { record: DocumentRecord; groupTag: DocGroupTag }[];
      suggestedQuestion?: string;
    }) => {
      if (payload.docs.length === 0) return;
      cancelInFlightAnalysis();

      const currentParsed = parseDocumentsJson(jsonText);
      const existingDocs = currentParsed.error ? [] : currentParsed.documents;
      const incomingRecords = payload.docs.map((item) => item.record);
      const dedupedRecords = allocateUniqueIds(existingDocs, incomingRecords);

      const nextDocs = [...existingDocs, ...dedupedRecords];
      baseDocsRef.current = nextDocs;
      setBaseDocuments(nextDocs);
      setJsonText(JSON.stringify(nextDocs, null, 2));

      setManualGroupTags((prev) => {
        const next = { ...prev };
        dedupedRecords.forEach((rec, idx) => {
          next[rec.id] = payload.docs[idx].groupTag;
        });
        return next;
      });

      if (payload.suggestedQuestion && !question.trim()) {
        setQuestion(payload.suggestedQuestion);
      }

      // Uploaded docs blend cleanly; disable sample-only twists
      if (hasActiveTwists(twistsRef.current)) {
        twistsRef.current = DEFAULT_TWIST_STATE;
        setTwists(DEFAULT_TWIST_STATE);
      }
      activeSampleIdRef.current = null;
      setActiveSampleId(null);
      setIsCustomJson(false);
      setHasPendingChanges(true);
      applyHoverState(null);

      flashHighlight(
        dedupedRecords.map((d) => d.id),
        "added"
      );

      const count = dedupedRecords.length;
      showToast("ok", `Added ${count} ${count === 1 ? "doc" : "docs"}`);
    },
    [
      applyHoverState,
      cancelInFlightAnalysis,
      flashHighlight,
      jsonText,
      question,
      showToast,
    ]
  );

  const handleChangeDocGroup = useCallback(
    (docId: string, tag: DocGroupTag) => {
      setManualGroupTags((prev) => ({ ...prev, [docId]: tag }));
    },
    []
  );

  const handleRemoveDoc = useCallback(
    (docId: string) => {
      cancelInFlightAnalysis();
      const currentParsed = parseDocumentsJson(jsonText);
      if (currentParsed.error) return;

      const nextDocs = currentParsed.documents.filter((d) => d.id !== docId);
      const nextBase = baseDocsRef.current.filter((d) => d.id !== docId);
      baseDocsRef.current = nextBase;
      setBaseDocuments(nextBase);
      setJsonText(JSON.stringify(nextDocs, null, 2));
      setManualGroupTags((prev) => {
        if (!(docId in prev)) return prev;
        const next = { ...prev };
        delete next[docId];
        return next;
      });
      if (nextDocs.length === 0) {
        questionInputRef.current?.blur();
        activeSampleIdRef.current = null;
        twistsRef.current = DEFAULT_TWIST_STATE;
        setActiveSampleId(null);
        setTwists(DEFAULT_TWIST_STATE);
        setIsCustomJson(false);
        if (!question.trim()) {
          setResult(null);
          setJointCheck(null);
          setAnalysisError(null);
          setHasPendingChanges(false);
        } else {
          setHasPendingChanges(true);
        }
      } else {
        setHasPendingChanges(true);
      }
      applyHoverState(null);
    },
    [applyHoverState, cancelInFlightAnalysis, jsonText, question]
  );

  const handleSmartFillQuestion = useCallback(
    (suggested: string, force = false) => {
      setQuestion((prev) => {
        if (force || !prev.trim()) {
          return suggested;
        }
        return prev;
      });
      setAnalysisError(null);
      setHasPendingChanges(true);
    },
    []
  );

  const handleQuestionChange = (val: string) => {
    cancelInFlightAnalysis();
    setQuestion(val);
    setAnalysisError(null);
    setHasPendingChanges(true);
  };

  const isEmptyDocs = !isAnalyzing && documents.length === 0;

  const canAnalyze =
    !isAnalyzing &&
    question.trim().length > 0 &&
    jsonText.trim().length > 0 &&
    !jsonError &&
    documents.length > 0;

  const handleAnalyze = useCallback(() => {
    if (
      isAnalyzingRef.current ||
      isAnalyzing ||
      jsonError ||
      documents.length === 0 ||
      !question.trim()
    ) {
      return;
    }
    applyHoverState(null);
    clearHighlight();
    setHasPendingChanges(false);
    setAnalysisError(null);

    const caseId = activeSampleId
      ? `sample-${activeSampleId}${hasActiveTwists(twists) ? "-twist" : ""}`
      : "custom-case";

    const currentJointCheck: JointCheckInfo | null =
      questionMatch.multiStudent || questionMatch.multiCompany
        ? {
            kind:
              questionMatch.multiStudent && questionMatch.multiCompany
                ? "both"
                : questionMatch.multiStudent
                ? "students"
                : "companies",
            studentCount: questionMatch.studentEntityCount,
            companyCount: questionMatch.companyEntityCount,
          }
        : null;

    // CRITICAL: Always send the full combined `documents` array unchanged (1 API call per click).
    void analyzeViaApi(caseId, question, documents, currentJointCheck);

    // Mobile / narrow stacked layout only: glide smoothly down to the verdict (never on desktop)
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(max-width: 1023px)").matches
    ) {
      window.requestAnimationFrame(() => {
        smoothScrollTo("results-panel", -16, { durationMs: 1150 });
      });
    }
  }, [
    activeSampleId,
    analyzeViaApi,
    applyHoverState,
    clearHighlight,
    documents,
    isAnalyzing,
    jsonError,
    question,
    questionMatch.companyEntityCount,
    questionMatch.multiCompany,
    questionMatch.multiStudent,
    questionMatch.studentEntityCount,
    twists,
  ]);

  const activeTwistLabels = useMemo(
    () => TWIST_OPTIONS.filter((opt) => twists[opt.key]).map((opt) => opt.label),
    [twists]
  );

  // Lightweight keyboard shortcuts (ignored while typing in inputs/textareas)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (uploadModalOpen) return;
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT" ||
        Boolean(target?.isContentEditable) ||
        Boolean(target?.closest("[contenteditable='true']"));
      if (isTyping) return;

      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        handleAnalyze();
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;

      if (e.key === "1" || e.key === "2" || e.key === "3") {
        const sample = SAMPLE_CASES[Number(e.key) - 1];
        if (sample) {
          e.preventDefault();
          handleSelectSample(sample);
        }
        return;
      }

      if (e.key === "j" || e.key === "J") {
        e.preventDefault();
        applyHoverState(null);
        setViewMode((prev) => (prev === "visual" ? "json" : "visual"));
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [applyHoverState, handleAnalyze, handleSelectSample, uploadModalOpen]);

  const hasAnythingToReset =
    documents.length > 0 ||
    question.trim().length > 0 ||
    Boolean(result) ||
    Boolean(uploadStatus);

  const isEmptyWorkspace =
    documents.length === 0 &&
    removedDocs.length === 0 &&
    !jsonError &&
    !result &&
    !isAnalyzing &&
    !analysisError;

  const prevModalOpenRef = useRef(false);
  const prevDocCountRef = useRef(documents.length);

  // Immediately reset the custom cursor when the Add docs modal opens or docs appear
  useEffect(() => {
    const modalJustOpened = !prevModalOpenRef.current && uploadModalOpen;
    const docsJustLoaded = prevDocCountRef.current === 0 && documents.length > 0;
    prevModalOpenRef.current = uploadModalOpen;
    prevDocCountRef.current = documents.length;

    if (modalJustOpened || docsJustLoaded) {
      window.dispatchEvent(new CustomEvent("cw-cursor-reset"));
    }
    if (
      documents.length === 0 &&
      typeof document !== "undefined" &&
      document.activeElement === questionInputRef.current
    ) {
      questionInputRef.current?.blur();
    }
  }, [documents.length, uploadModalOpen]);

  const handleDropFiles = useCallback((files: File[]) => {
    if (files.length === 0) return;
    setPendingUploadFiles(files);
    setUploadModalOpen(true);
  }, []);

  const handleCloseUploadModal = useCallback(() => {
    setUploadModalOpen(false);
    setPendingUploadFiles(null);
  }, []);

  const handleInitialFilesConsumed = useCallback(() => {
    setPendingUploadFiles(null);
  }, []);

  return (
    <div className="min-h-dvh bg-[var(--background)] text-[var(--foreground)] selection:bg-[#FF4D2D]/25 selection:text-[var(--foreground)]">
      {/* Keyboard skip link */}
      <a
        href="#workbench"
        onClick={(e) => {
          e.preventDefault();
          smoothScrollTo("workbench", -16);
          const heading = document.getElementById("workbench-heading");
          heading?.focus();
        }}
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[110] focus:rounded-full focus:bg-[var(--inverse-bg)] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-[var(--inverse-fg)] focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-[#FF4D2D]"
      >
        Skip to Workbench
      </a>

      <CursorGlowTracker />
      <SmoothScroll />
      <ScrollProgressBar />
      <PullCordToggle />
      <CustomCursor />

      <UploadModal
        open={uploadModalOpen}
        onClose={handleCloseUploadModal}
        onCommit={handleUploadCommit}
        initialFiles={pendingUploadFiles}
        onInitialFilesConsumed={handleInitialFilesConsumed}
      />

      <main>
        <HeroSection />
        <HowItWorksSection />

        {/* Compact, calm Workbench */}
        <section
          id="workbench"
          aria-labelledby="workbench-heading"
          className="min-h-[calc(100vh-4rem)] scroll-mt-4 bg-[var(--surface)]"
        >
          <div className="mx-auto max-w-[1320px] px-5 pt-10 pb-20 sm:px-8 sm:pt-12 sm:pb-24 lg:px-12">
            {/* Heading + 1 short line */}
            <div className="border-b border-[var(--border-hairline)] pb-4">
              <ScrollReveal variant="unmask">
                <h2
                  id="workbench-heading"
                  tabIndex={-1}
                  className="text-2xl font-semibold tracking-[-0.03em] text-[var(--foreground)] focus:outline-none sm:text-3xl"
                >
                  Workbench
                </h2>
              </ScrollReveal>
              </div>

            {/* Controls row: Sample cases + Reset */}
            <div className="mt-4 flex flex-wrap items-center gap-1.5">
              <span className="mr-0.5 text-[12px] font-medium text-[var(--ink-muted)]">
                Sample cases:
              </span>
              <div
                role="group"
                aria-label="Sample student cases"
                className="flex flex-wrap items-center gap-1.5"
              >
                {SAMPLE_CASES.map((sample, idx) => {
                  const isActive = !isCustomJson && activeSampleId === sample.id;
                  return (
                    <MagneticButton
                      key={sample.id}
                      type="button"
                      strength={0.12}
                      ariaPressed={isActive}
                      dataCursor="LOAD"
                      title={`${sample.description} (Shortcut: ${idx + 1})`}
                      onClick={() => handleSelectSample(sample)}
                      className={`cw-glow cw-glow-sm inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11.5px] font-medium transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D2D] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--surface)] cursor-pointer ${
                        isActive
                          ? "cw-glow-inverse border-[var(--inverse-bg)] bg-[var(--inverse-bg)] text-[var(--inverse-fg)]"
                          : "border-[var(--border-hairline)] bg-[var(--background)] text-[var(--ink-secondary)] hover:border-[var(--foreground)]/35 hover:text-[var(--foreground)]"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                          isActive ? "bg-[#FF4D2D]" : "bg-[var(--ink-muted)]/60"
                        }`}
                      />
                      <span>{sample.label}</span>
                    </MagneticButton>
                  );
                })}

                <button
                  type="button"
                  onClick={handleResetAll}
                  disabled={!hasAnythingToReset}
                  title="Clear all docs, question, twists, and results"
                  className="cw-glow cw-glow-sm inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hairline)] bg-[var(--background)] px-3 py-1 text-[11.5px] font-medium text-[var(--ink-secondary)] transition-colors duration-150 hover:border-[var(--foreground)]/35 hover:text-[var(--foreground)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D2D] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--surface)] disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
                >
                  <RotateCcw aria-hidden="true" className="h-3 w-3" />
                  <span>Reset</span>
                </button>
              </div>
            </div>

            {/* Main action bar: Question + Check Answer button side-by-side */}
            <div className="mt-2.5 flex flex-col gap-2.5 lg:flex-row lg:items-stretch">
              <div
                data-cw-locked={documents.length === 0 ? "true" : undefined}
                className={`min-w-0 flex-1 rounded-xl border transition-colors ${
                  documents.length === 0
                    ? "cursor-default border-[var(--border-soft)] bg-[var(--surface-subtle)] opacity-70"
                    : "cw-glow border-[var(--border-hairline)] bg-[var(--background)] focus-within:border-[var(--border-strong)] focus-within:bg-[var(--surface)] focus-within:ring-2 focus-within:ring-[var(--foreground)]/12"
                }`}
              >
                <label htmlFor="eligibility-question" className="sr-only">
                  Question
                </label>
                <textarea
                  ref={questionInputRef}
                  id="eligibility-question"
                  rows={2}
                  disabled={documents.length === 0}
                  tabIndex={documents.length === 0 ? -1 : undefined}
                  aria-disabled={documents.length === 0 ? true : undefined}
                  value={question}
                  onChange={(e) => handleQuestionChange(e.target.value)}
                  placeholder={
                    documents.length === 0
                      ? "Upload some docs first, or pick a sample case above."
                      : "Who's applying where? e.g. Is Priya eligible for Acme SDE?"
                  }
                  className={`relative z-10 h-full min-h-[54px] w-full resize-none rounded-xl bg-transparent px-3.5 py-2.5 text-[14px] leading-snug text-[var(--foreground)] placeholder:text-[var(--ink-subtle)] focus:outline-none ${
                    documents.length === 0
                      ? "pointer-events-none select-none caret-transparent cursor-default text-[var(--ink-disabled)] placeholder:text-[var(--ink-disabled)]"
                      : "pointer-events-auto"
                  }`}
                />
              </div>

              <div className="relative flex shrink-0 items-stretch lg:w-[190px]">
                {hasPendingChanges && !isAnalyzing && canAnalyze && (
                  <span
                    aria-hidden="true"
                    className="cw-analyze-beacon pointer-events-none absolute -inset-[3px] rounded-xl border-2 border-[#FF4D2D]/70"
                  />
                )}

                <MagneticButton
                  type="button"
                  strength={0.18}
                  dataCursor={
                    isAnalyzing
                      ? undefined
                      : isEmptyDocs
                      ? "Add docs"
                      : canAnalyze
                      ? "RUN"
                      : undefined
                  }
                  title={
                    isAnalyzing
                      ? "Checking eligibility…"
                      : isEmptyDocs
                      ? "Add docs to check eligibility"
                      : jsonError
                      ? "Fix JSON syntax to check eligibility"
                      : !question.trim()
                      ? "Enter a question to check eligibility"
                      : "Check Answer (Ctrl/Cmd + Enter)"
                  }
                  onClick={
                    isEmptyDocs ? () => setUploadModalOpen(true) : handleAnalyze
                  }
                  disabled={isAnalyzing || (!isEmptyDocs && !canAnalyze)}
                  ariaDisabled={isEmptyDocs}
                  className={`cw-glow group relative flex w-full items-center justify-center gap-2 overflow-hidden rounded-xl border px-5 py-3 text-sm font-semibold transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D2D] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--surface)] ${
                    isAnalyzing
                      ? "cursor-wait border-[#141311] bg-[#141311] text-white shadow-[var(--btn-shadow-full)] dark:border-[#f4f1ec] dark:bg-[#f4f1ec] dark:text-[#141311]"
                      : isEmptyDocs
                      ? "cw-glow-allow-disabled cursor-pointer opacity-100 border-neutral-200 bg-[#f6f4ef] text-neutral-500 shadow-none hover:border-[#FF4D2D]/60 hover:text-neutral-900 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-white/50 dark:hover:border-[#FF4D2D]/60 dark:hover:text-white"
                      : "cw-glow-inverse cursor-pointer border-[#141311] bg-[#141311] text-white shadow-[var(--btn-shadow-full)] hover:border-[#FF4D2D] hover:bg-[#141311] hover:text-white dark:border-[#f4f1ec] dark:bg-[#f4f1ec] dark:text-[#141311] dark:hover:border-[#FF4D2D] dark:hover:bg-[#f4f1ec] dark:hover:text-[#141311] disabled:cursor-not-allowed disabled:border-neutral-200 disabled:bg-[#f6f4ef] disabled:text-neutral-400 disabled:shadow-none disabled:hover:border-neutral-200 disabled:hover:bg-[#f6f4ef] disabled:hover:text-neutral-400 dark:disabled:border-white/10 dark:disabled:bg-[#1d1c19] dark:disabled:text-white/40 dark:disabled:hover:border-white/10 dark:disabled:hover:bg-[#1d1c19] dark:disabled:hover:text-white/40"
                  } ${
                    hasPendingChanges && !isAnalyzing && canAnalyze
                      ? "ring-2 ring-[#FF4D2D]/45"
                      : ""
                  }`}
                >
                  {isAnalyzing ? (
                    <>
                      <span
                        aria-hidden="true"
                        className="cw-scan-bar pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/25 to-transparent dark:via-[#141311]/12"
                      />
                      <Loader2
                        aria-hidden="true"
                        className="h-4 w-4 animate-spin motion-reduce:animate-none"
                      />
                      <span>Checking…</span>
                    </>
                  ) : (
                    <>
                      <Play
                        aria-hidden="true"
                        className="h-3.5 w-3.5 fill-current transition-transform duration-200 motion-reduce:transition-none group-hover:scale-110"
                      />
                      <span>Check Answer</span>
                    </>
                  )}
                </MagneticButton>
              </div>
            </div>

            {/* Inline multi-student / multi-company notice + one-click quick-switch pills */}
            {(questionMatch.multiStudent || questionMatch.multiCompany) && (
              <div
                role="status"
                aria-live="polite"
                className="cw-animate-verdict mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 rounded-xl border border-amber-300/80 bg-amber-50/75 px-3 py-2 text-[12px] text-amber-950 dark:border-amber-500/35 dark:bg-amber-950/35 dark:text-amber-100"
              >
                <AlertTriangle
                  aria-hidden="true"
                  className="h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-amber-400"
                />
                <span>
                  {questionMatch.multiStudent && questionMatch.multiCompany
                    ? `${questionMatch.studentEntityCount} students & ${questionMatch.companyEntityCount} companies in one question — this checker gives one verdict at a time.`
                    : questionMatch.multiStudent
                    ? `${questionMatch.studentEntityCount} students in one question — this checker gives one verdict at a time.`
                    : `${questionMatch.companyEntityCount} companies in one question — this checker gives one verdict at a time.`}
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {questionMatch.studentQuickSwitches.map((opt) => (
                    <button
                      key={`sw-s-${opt.id}`}
                      type="button"
                      onClick={() => handleQuestionChange(opt.nextQuestion)}
                      title={`Switch question to: ${opt.nextQuestion}`}
                      className="cw-glow cw-glow-sm inline-flex items-center rounded-full border border-amber-400/70 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-amber-950 transition-colors hover:border-[#FF4D2D] hover:text-[var(--accent-text)] dark:border-amber-500/45 dark:bg-amber-950/80 dark:text-amber-100 dark:hover:border-[#FF4D2D] cursor-pointer"
                    >
                      Check {opt.label} only
                    </button>
                  ))}
                  {questionMatch.companyQuickSwitches.map((opt) => (
                    <button
                      key={`sw-c-${opt.id}`}
                      type="button"
                      onClick={() => handleQuestionChange(opt.nextQuestion)}
                      title={`Switch question to: ${opt.nextQuestion}`}
                      className="cw-glow cw-glow-sm inline-flex items-center rounded-full border border-amber-400/70 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-amber-950 transition-colors hover:border-[#FF4D2D] hover:text-[var(--accent-text)] dark:border-amber-500/45 dark:bg-amber-950/80 dark:text-amber-100 dark:hover:border-[#FF4D2D] cursor-pointer"
                    >
                      Check {opt.label} only
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Twists row: interactive for sample cases, softly disabled otherwise */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-soft)] pb-4">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[12px] font-medium text-[var(--ink-muted)]">
                  Add a twist:
                </span>
                {TWIST_OPTIONS.map((twist) => {
                  const active = twistsEnabled && twists[twist.key];
                  const Icon = TWIST_ICON[twist.key];
                  return (
                    <button
                      key={twist.key}
                      type="button"
                      disabled={!twistsEnabled}
                      aria-pressed={active}
                      title={
                        twistsEnabled
                          ? `${twist.description} (${twist.hint})`
                          : "Load a sample case to use twists"
                      }
                      onClick={() => handleToggleTwist(twist.key)}
                      className={`cw-glow cw-glow-sm inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11.5px] font-medium transition-colors duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF4D2D] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--surface)] ${
                        !twistsEnabled
                          ? "cursor-not-allowed border-[var(--border-soft)] bg-[var(--surface-subtle)] text-[var(--ink-disabled)] opacity-55"
                          : active
                          ? "cursor-pointer border-[#FF4D2D] bg-[var(--accent-soft)] text-[var(--accent-text)]"
                          : "cursor-pointer border-[var(--border-hairline)] bg-[var(--surface)] text-[var(--ink-secondary)] hover:border-[var(--foreground)]/30 hover:text-[var(--foreground)]"
                      }`}
                    >
                      <Icon aria-hidden="true" className="h-3 w-3 shrink-0" />
                      <span>{twist.label}</span>
                    </button>
                  );
                })}
              </div>

              {hasPendingChanges && !isAnalyzing && canAnalyze && (
                <p className="text-[11.5px] font-medium text-[var(--accent-text)]">
                  {result
                    ? "Updated — click Check Answer to re-run"
                    : "Ready — click Check Answer"}
                </p>
              )}
            </div>

            {/* Clean 2-column grid */}
            <div
              className={`mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-7 ${
                isEmptyWorkspace ? "items-stretch" : "items-start"
              }`}
            >
              <div
                className={`flex flex-col lg:col-span-5 ${
                  isEmptyWorkspace ? "" : "lg:sticky lg:top-6 lg:self-start"
                }`}
              >
                <InputPanel
                  jsonError={jsonError}
                  documents={documents}
                  manualGroupTags={manualGroupTags}
                  onChangeDocGroup={handleChangeDocGroup}
                  onRemoveDoc={handleRemoveDoc}
                  onOpenUploadModal={() => setUploadModalOpen(true)}
                  onDropFiles={handleDropFiles}
                  onSmartFillQuestion={handleSmartFillQuestion}
                  removedDocs={removedDocs}
                  activeTwistDocIds={activeTwistDocIds}
                  classificationById={classificationById}
                  citedIds={citedIds}
                  supersededIds={supersededIds}
                  uploadStatus={uploadStatus}
                  recentlyHighlighted={recentlyHighlighted}
                  hoveredDocId={hoveredDocId}
                  focusedDocId={focusedDocId}
                  onFocusDocChange={setFocusedDocId}
                  onHoverDoc={handleHoverFromPool}
                  questionMatchedIds={questionMatch.matchedIds}
                />
              </div>

              <div
                id="results-panel"
                className="flex flex-col scroll-mt-6 lg:col-span-7"
              >
                <ResultsPanel
                  result={result}
                  allDocuments={documents}
                  isAnalyzing={isAnalyzing}
                  analysisError={analysisError}
                  onRetryAnalyze={handleAnalyze}
                  jointCheck={jointCheck}
                  viewMode={viewMode}
                  onViewModeChange={setViewMode}
                  hoveredDocId={hoveredDocId}
                  onHoverDoc={handleHoverFromResults}
                  onSelectDoc={(id) => setFocusedDocId(id)}
                  inputSnapshot={{
                    docCount: documents.length,
                    activeTwistLabels,
                    hasPendingChanges,
                  }}
                />
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
