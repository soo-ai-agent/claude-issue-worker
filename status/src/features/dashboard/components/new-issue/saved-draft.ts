import { loadStoredText, saveStoredText } from "@/lib/storage";

interface SavedDraft {
  message: string;
  title: string;
  body: string;
  runId: number;
}

const NO_SAVED_DRAFT: SavedDraft = { message: "", title: "", body: "", runId: 0 };

export function loadSavedDraft(key: string): SavedDraft {
  let saved: unknown;
  try {
    saved = JSON.parse(loadStoredText(key) || "null");
  } catch {
    return NO_SAVED_DRAFT;
  }
  return isSavedDraft(saved) ? saved : NO_SAVED_DRAFT;
}

function isSavedDraft(value: unknown): value is SavedDraft {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const hasMessage = "message" in value && typeof value.message === "string";
  const hasTitle = "title" in value && typeof value.title === "string";
  const hasBody = "body" in value && typeof value.body === "string";
  const hasRunId = "runId" in value && typeof value.runId === "number";
  return hasMessage && hasTitle && hasBody && hasRunId;
}

export function saveDraft(key: string, draft: SavedDraft | null) {
  saveStoredText(key, draft === null ? "" : JSON.stringify(draft));
}
