import { type Dispatch, type RefObject, type SetStateAction, useEffect, useRef, useState } from "react";

import { REPOSITORY } from "@/config/dashboard";
import { type DraftSet, draftKey, isDraftKeyOf, parseDraftSet } from "@/features/editor/utils/drafts";
import { isStoredEvent, readStored, removeStored, storedKeys, writeStored } from "@/lib/storage";

const SAVE_DELAY_MS: number = 300;

function read(key: string): string | null {
  try {
    return readStored(key);
  } catch {
    return null;
  }
}

function save(key: string, set: DraftSet): boolean {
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

export function clearStoredDrafts(): void {
  try {
    storedKeys().filter((key: string): boolean => isDraftKeyOf(REPOSITORY, key)).forEach(removeStored);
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
  const key: string = draftKey(REPOSITORY, branch);
  const [drafts, setState] = useState<DraftSet>((): DraftSet => parseDraftSet(read(key)));
  const [isSaveFailed, setIsSaveFailed] = useState<boolean>(false);
  const latest: RefObject<DraftSet> = useRef<DraftSet>(drafts);
  // 보기만 한 탭이 옛 수정으로 다른 탭의 수정을 덮지 않게 한다
  const isDirty: RefObject<boolean> = useRef<boolean>(false);
  const hasDrafts: boolean = Object.keys(drafts.files).length > 0;

  function setDrafts(action: SetStateAction<DraftSet>): void {
    isDirty.current = true;
    setState(action);
  }

  useEffect((): (() => void) | undefined => {
    latest.current = drafts;
    if (!isDirty.current) {
      return undefined;
    }
    const timer: number = window.setTimeout((): void => {
      isDirty.current = false;
      setIsSaveFailed(!save(key, drafts));
    }, SAVE_DELAY_MS);
    return (): void => window.clearTimeout(timer);
  }, [key, drafts]);

  useEffect((): (() => void) => {
    function flush(): void {
      if (isDirty.current) {
        isDirty.current = false;
        save(key, latest.current);
      }
    }
    function sync(event: StorageEvent): void {
      if (isStoredEvent(event, key) && !isDirty.current) {
        setState(parseDraftSet(event.newValue));
      }
    }
    window.addEventListener("pagehide", flush);
    window.addEventListener("storage", sync);
    return (): void => {
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("storage", sync);
      flush();
    };
  }, [key]);

  useEffect((): (() => void) | undefined => {
    if (!hasDrafts) {
      return undefined;
    }
    function warn(event: BeforeUnloadEvent): void {
      event.preventDefault();
    }
    window.addEventListener("beforeunload", warn);
    return (): void => window.removeEventListener("beforeunload", warn);
  }, [hasDrafts]);

  return { drafts: drafts, setDrafts: setDrafts, isSaveFailed: isSaveFailed };
}
