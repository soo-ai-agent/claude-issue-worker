import { type Dispatch, type SetStateAction, useEffect, useRef, useState } from "react";

import { REPOSITORY } from "@/config/dashboard";
import { type DraftSet, getDraftKey, isRepositoryDraftKey, parseDraftSet } from "@/features/editor/utils/drafts";
import { isStoredEvent, readStored, removeStored, readStoredKeys, writeStored } from "@/lib/storage";

const SAVE_DELAY_MS = 300;

function tryRead(key: string): string | null {
  try {
    return readStored(key);
  } catch {
    return null;
  }
}

function trySave(key: string, set: DraftSet): boolean {
  try {
    if (Object.keys(set.files).length === 0 && set.committed === null) {
      removeStored(key);
    } else {
      writeStored(key, JSON.stringify(set));
    }
    return true;
  } catch {
    return false;
  }
}

export function clearStoredDrafts() {
  try {
    readStoredKeys().filter((key) => isRepositoryDraftKey(REPOSITORY, key)).forEach(removeStored);
  } catch {
    // 저장소가 막힌 브라우저에는 지울 수정도 없다
  }
}

export interface Drafts {
  readonly drafts: DraftSet;
  readonly setDrafts: Dispatch<SetStateAction<DraftSet>>;
  readonly isSaveFailed: boolean;
}

export function useDrafts(branch: string): Drafts {
  const key = getDraftKey(REPOSITORY, branch);
  const [drafts, setState] = useState<DraftSet>(() => parseDraftSet(tryRead(key)));
  const [isSaveFailed, setIsSaveFailed] = useState(false);
  const latestDraftsRef = useRef<DraftSet>(drafts);
  // 보기만 한 탭이 옛 수정으로 다른 탭의 수정을 덮지 않게 한다
  const hasUnsavedRef = useRef(false);
  const hasDrafts = Object.keys(drafts.files).length > 0;

  function setDrafts(action: SetStateAction<DraftSet>) {
    hasUnsavedRef.current = true;
    setState(action);
  }

  useEffect((): (() => void) | undefined => {
    latestDraftsRef.current = drafts;
    if (!hasUnsavedRef.current) {
      return undefined;
    }
    const timer = window.setTimeout(() => {
      hasUnsavedRef.current = false;
      setIsSaveFailed(!trySave(key, drafts));
    }, SAVE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [key, drafts]);

  useEffect(() => {
    function saveNow() {
      if (hasUnsavedRef.current) {
        hasUnsavedRef.current = false;
        trySave(key, latestDraftsRef.current);
      }
    }
    function takeOtherTabDrafts(event: StorageEvent) {
      if (isStoredEvent(event, key) && !hasUnsavedRef.current) {
        setState(parseDraftSet(event.newValue));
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

  useEffect((): (() => void) | undefined => {
    if (!hasDrafts) {
      return undefined;
    }
    function askBeforeClose(event: BeforeUnloadEvent) {
      event.preventDefault();
    }
    window.addEventListener("beforeunload", askBeforeClose);
    return () => window.removeEventListener("beforeunload", askBeforeClose);
  }, [hasDrafts]);

  return { drafts: drafts, setDrafts: setDrafts, isSaveFailed: isSaveFailed };
}
