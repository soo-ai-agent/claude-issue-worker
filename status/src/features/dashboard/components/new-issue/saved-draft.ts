import { loadStoredText, saveStoredText } from "@/lib/storage";

export interface SavedDraft {
  message: string;
  title: string;
  body: string;
  runId: number;
}

const NO_SAVED_DRAFT: SavedDraft = { message: "", title: "", body: "", runId: 0 };

export function loadSavedDraft(key: string): SavedDraft {
  try {
    const storedValue: unknown = JSON.parse(loadStoredText(key));
    return isSavedDraft(storedValue) ? storedValue : NO_SAVED_DRAFT;
  } catch {
    return NO_SAVED_DRAFT;
  }
}

function isSavedDraft(value: unknown): value is SavedDraft {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const hasMessage: boolean = "message" in value && typeof value.message === "string";
  const hasTitle: boolean = "title" in value && typeof value.title === "string";
  const hasBody: boolean = "body" in value && typeof value.body === "string";
  const hasRunId: boolean = "runId" in value && typeof value.runId === "number";
  return hasMessage && hasTitle && hasBody && hasRunId;
}

export function saveDraft(key: string, draft: SavedDraft): void {
  saveStoredText(key, JSON.stringify(draft));
}
