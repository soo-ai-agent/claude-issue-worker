import { type Dispatch, type SetStateAction, useEffect, useRef, useState, type RefObject } from "react";
import { useBeforeUnload } from "react-router";

import { REPOSITORY } from "@/config/dashboard";
import { type Draft, type DraftSet, EMPTY_DRAFTS, getDraftKey, isRepositoryDraftKey, makeDraftSetJson, parseDraftSet, removeUploadedDrafts } from "@/features/editor/utils/drafts";
import { isStoredEvent, readStored, readStoredKeys, removeStored, writeStored } from "@/lib/storage";

const SAVE_DELAY_MS: number = 300;

export interface DraftStore {
  drafts: DraftSet;
  setDrafts: Dispatch<SetStateAction<DraftSet>>;
  finishCommit: (sha: string, uploaded: Record<string, Draft>) => void;
  isSaveFailed: boolean;
}

export function useDrafts(branch: string): DraftStore {
  const key: string = getDraftKey(REPOSITORY, branch);
  const [drafts, setDraftsState] = useState<DraftSet>((): DraftSet => loadDrafts(key));
  const [isSaveFailed, setIsSaveFailed] = useState<boolean>(false);
  const latestDraftsRef: RefObject<DraftSet> = useRef(drafts);
  const hasUnsavedRef: RefObject<boolean> = useRef(false);
  const hasDrafts: boolean = Object.keys(drafts.files).length > 0;

  function setDrafts(action: SetStateAction<DraftSet>): void {
    hasUnsavedRef.current = true;
    setDraftsState(action);
  }

  // React 는 떠난 화면의 상태를 바꾸지 않아 저장해 둔 수정도 바로 바꾼다
  function finishCommit(sha: string, uploaded: Record<string, Draft>): void {
    const change = (set: DraftSet): DraftSet => ({ ...removeUploadedDrafts(set, uploaded), committed: sha });
    setDrafts(change);
    if (saveDrafts(key, change(loadDrafts(key)))) {
      sendStoredEvent(key);
    }
  }

  useEffect((): (() => void) => {
    latestDraftsRef.current = drafts;
    const timer: number = window.setTimeout((): void => {
      if (hasUnsavedRef.current) {
        hasUnsavedRef.current = false;
        setIsSaveFailed(!saveDrafts(key, drafts));
      }
    }, SAVE_DELAY_MS);
    return (): void => window.clearTimeout(timer);
  }, [key, drafts]);

  useEffect((): (() => void) => {
    function saveNow(): void {
      if (hasUnsavedRef.current) {
        hasUnsavedRef.current = false;
        saveDrafts(key, latestDraftsRef.current);
      }
    }
    function takeOtherTabDrafts(event: StorageEvent): void {
      if (isStoredEvent(event, key) && !hasUnsavedRef.current) {
        setDraftsState(parseDraftSet(event.newValue ?? ""));
      }
    }
    window.addEventListener("pagehide", saveNow);
    window.addEventListener("storage", takeOtherTabDrafts);
    return (): void => {
      window.removeEventListener("pagehide", saveNow);
      window.removeEventListener("storage", takeOtherTabDrafts);
      saveNow();
    };
  }, [key]);

  useBeforeUnload((event: BeforeUnloadEvent): void => {
    if (hasDrafts) {
      event.preventDefault();
    }
  });

  return { drafts, setDrafts, finishCommit, isSaveFailed };
}

export function clearStoredDrafts(): void {
  try {
    const draftKeys: string[] = readStoredKeys().filter((key: string): boolean => isRepositoryDraftKey(REPOSITORY, key));
    draftKeys.forEach(removeStored);
  } catch {
    // 저장소가 막힌 브라우저에는 지울 수정도 없다
  }
}

// 브라우저는 storage 이벤트를 다른 탭에만 보내서, 떠났다가 돌아온 화면에는 직접 알린다
function sendStoredEvent(key: string): void {
  const newValue: string = readStored(key);
  const storageArea: Storage = window.localStorage;
  window.dispatchEvent(new StorageEvent("storage", { key, newValue, storageArea }));
}

function loadDrafts(key: string): DraftSet {
  try {
    return parseDraftSet(readStored(key));
  } catch {
    return EMPTY_DRAFTS;
  }
}

function saveDrafts(key: string, set: DraftSet): boolean {
  const isEmpty: boolean = Object.keys(set.files).length === 0 && set.committed === "";
  try {
    if (isEmpty) {
      removeStored(key);
    } else {
      writeStored(key, makeDraftSetJson(set));
    }
    return true;
  } catch {
    return false;
  }
}
