import { type SetStateAction, useEffect, useRef, useState, type RefObject } from "react";

import { REPOSITORY } from "@/config/dashboard";
import { type Draft, type DraftSet, EMPTY_DRAFTS, getDraftKey, isRepositoryDraftKey, parseDraftSet, removeUploadedDrafts } from "@/features/editor/utils/drafts";
import { isStoredEvent, readStored, readStoredKeys, removeStored, writeStored } from "@/lib/storage";

const SAVE_DELAY_MS: number = 300;

export function useDrafts(branch: string) {
  const key: string = getDraftKey(REPOSITORY, branch);
  const [drafts, setDraftsState] = useState<DraftSet>((): DraftSet => loadDrafts(key));
  const [isSaveFailed, setIsSaveFailed] = useState<boolean>(false);
  const latestDraftsRef: RefObject<DraftSet> = useRef(drafts);
  // 보기만 한 탭이 옛 수정으로 다른 탭의 수정을 덮지 않게 한다
  const hasUnsavedRef: RefObject<boolean> = useRef(false);
  const hasDrafts: boolean = Object.keys(drafts.files).length > 0;

  function setDrafts(action: SetStateAction<DraftSet>): void {
    hasUnsavedRef.current = true;
    setDraftsState(action);
  }

  // 올리는 사이 떠난 화면에서는 상태를 바꿔도 저장되지 않아 저장해 둔 수정도 바로 바꾼다
  function finishCommit(sha: string, uploaded: Record<string, Draft>): void {
    const change = (set: DraftSet) => ({ ...removeUploadedDrafts(set, uploaded), committed: sha });
    setDrafts(change);
    saveDrafts(key, change(loadDrafts(key)));
    sendStoredEvent(key);
  }

  useEffect((): (() => void) | undefined => {
    latestDraftsRef.current = drafts;
    if (!hasUnsavedRef.current) {
      return;
    }
    const timer: number = window.setTimeout((): void => {
      hasUnsavedRef.current = false;
      setIsSaveFailed(!saveDrafts(key, drafts));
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
        setDraftsState(parseDraftSet(event.newValue));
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

  useEffect((): (() => void) | undefined => {
    if (!hasDrafts) {
      return;
    }
    function askBeforeClose(event: BeforeUnloadEvent): void {
      event.preventDefault();
    }
    window.addEventListener("beforeunload", askBeforeClose);
    return (): void => window.removeEventListener("beforeunload", askBeforeClose);
  }, [hasDrafts]);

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
  try {
    const newValue: string | null = readStored(key);
    const storageArea: Storage = window.localStorage;
    window.dispatchEvent(new StorageEvent("storage", { key, newValue, storageArea }));
  } catch {
    // 저장소가 막힌 브라우저에는 알릴 수정도 없다
  }
}

function loadDrafts(key: string): DraftSet {
  try {
    return parseDraftSet(readStored(key));
  } catch {
    return EMPTY_DRAFTS;
  }
}

function saveDrafts(key: string, set: DraftSet): boolean {
  const isEmpty: boolean = Object.keys(set.files).length === 0 && set.committed === null;
  try {
    if (isEmpty) {
      removeStored(key);
    } else {
      writeStored(key, JSON.stringify(set));
    }
    return true;
  } catch {
    return false;
  }
}
