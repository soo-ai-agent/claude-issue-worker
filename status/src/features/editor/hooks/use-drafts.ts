// 아직 올리지 않은 수정을 브라우저에 저장해 두고, 화면을 다시 열어도 이어서 고치게 한다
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

  // 글자를 칠 때마다 저장하지 않고, 잠깐 멈추면 저장한다
  useEffect(() => {
    latestDraftsRef.current = drafts;
    if (!hasUnsavedRef.current) {
      return;
    }
    const timer = window.setTimeout(() => {
      hasUnsavedRef.current = false;
      setIsSaveFailed(!trySave(key, drafts));
    }, SAVE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [key, drafts]);

  // 화면을 떠날 때는 기다리지 않고 저장하고, 다른 탭이 저장한 수정은 받아 온다
  useEffect(() => {
    function saveNow() {
      if (hasUnsavedRef.current) {
        hasUnsavedRef.current = false;
        trySave(key, latestDraftsRef.current);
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

  // 올리지 않은 수정이 있으면 창을 닫기 전에 브라우저가 한 번 더 묻게 한다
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
    // 저장소가 막힌 브라우저에서는 빈 수정으로 시작한다
    return EMPTY_DRAFTS;
  }
}

// 저장하지 못했으면 false 를 돌려준다
function trySave(key: string, set: DraftSet): boolean {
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
