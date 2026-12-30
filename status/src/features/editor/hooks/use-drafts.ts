import { type SetStateAction, useEffect, useRef, useState } from "react";

import { REPOSITORY } from "@/config/dashboard";
import {
  type DraftSet,
  EMPTY_DRAFTS,
  getDraftKey,
  isRepositoryDraftKey,
  parseDraftSet,
} from "@/features/editor/utils/drafts";
import {
  isStoredEvent,
  readStored,
  readStoredKeys,
  removeStored,
  writeStored,
} from "@/lib/storage";

const SAVE_DELAY_MS = 300;

export function useDrafts(branch: string) {
  const key = getDraftKey(REPOSITORY, branch);
  const [drafts, setDraftsState] = useState(() => loadDrafts(key));
  const [isSaveFailed, setIsSaveFailed] = useState(false);
  const latestDraftsRef = useRef(drafts);
  // 보기만 한 탭이 옛 수정으로 다른 탭의 수정을 덮지 않게 한다
  const hasUnsavedRef = useRef(false);
  const hasDrafts = Object.keys(drafts.files).length > 0;

  function setDrafts(action: SetStateAction<DraftSet>) {
    hasUnsavedRef.current = true;
    setDraftsState(action);
  }

  useEffect(() => {
    latestDraftsRef.current = drafts;
    if (!hasUnsavedRef.current) {
      return;
    }
    const timer = window.setTimeout(() => {
      hasUnsavedRef.current = false;
      setIsSaveFailed(!saveDrafts(key, drafts));
    }, SAVE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [key, drafts]);

  useEffect(() => {
    function saveNow() {
      if (hasUnsavedRef.current) {
        hasUnsavedRef.current = false;
        saveDrafts(key, latestDraftsRef.current);
      }
    }
    function takeOtherTabDrafts(event: StorageEvent) {
      if (isStoredEvent(event, key) && !hasUnsavedRef.current) {
        setDraftsState(parseDraftSet(event.newValue));
      }
    }
    window.addEventListener("pagehide", saveNow);
    window.addEventListener("storage", takeOtherTabDrafts);
    return () => {
      window.removeEventListener("pagehide", saveNow);
      window.removeEventListener("storage", takeOtherTabDrafts);
      saveNow();
    };
  }, [key]);

  useEffect(() => {
    if (!hasDrafts) {
      return;
    }
    function askBeforeClose(event: BeforeUnloadEvent) {
      event.preventDefault();
    }
    window.addEventListener("beforeunload", askBeforeClose);
    return () => window.removeEventListener("beforeunload", askBeforeClose);
  }, [hasDrafts]);

  return { drafts, setDrafts, isSaveFailed };
}

export function clearStoredDrafts() {
  try {
    const draftKeys = readStoredKeys().filter((key) => isRepositoryDraftKey(REPOSITORY, key));
    draftKeys.forEach(removeStored);
  } catch {
    // 저장소가 막힌 브라우저에는 지울 수정도 없다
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
  const isEmpty = Object.keys(set.files).length === 0 && set.committed === null;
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
