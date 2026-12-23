import { type Dispatch, type SetStateAction, useCallback, useEffect, useRef, useState } from "react";

import { REPOSITORY } from "@/config/dashboard";
import { type DraftSet, draftKey, isDraftKeyOf, parseDraftSet } from "@/features/editor/utils/drafts";

// 글자를 칠 때마다 쓰지 않고 손이 멈춘 뒤에 쓴다. 큰 파일을 통째로 저장하는 일이라 매번 하면 버벅인다
const SAVE_DELAY_MS: number = 300;

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

// 저장하지 못하면(용량 초과, 저장소가 막힌 브라우저) false
function save(key: string, set: DraftSet): boolean {
  try {
    if (Object.keys(set.files).length === 0 && set.committed === null) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, JSON.stringify(set));
    }
    return true;
  } catch {
    return false;
  }
}

/** 이 저장소에서 아직 올리지 않은 수정을 모두 지웁니다. 토큰을 지울 때(로그아웃) 코드가 이 브라우저에 남지 않게 해요. */
export function clearStoredDrafts(): void {
  try {
    Object.keys(window.localStorage).filter((key: string) => isDraftKeyOf(REPOSITORY, key)).forEach((key: string) => window.localStorage.removeItem(key));
  } catch {
    // 저장소가 막힌 브라우저에는 남은 것도 없다
  }
}

export interface Drafts {
  readonly drafts: DraftSet;
  readonly setDrafts: Dispatch<SetStateAction<DraftSet>>;
  // 브라우저 저장소에 쓰지 못했다. 화면을 닫으면 수정이 사라진다
  readonly isSaveFailed: boolean;
}

/**
 * 이 이슈에서 아직 커밋하지 않은 수정입니다. 새로 고쳐도 남게 브라우저 저장소(localStorage)에 둬요.
 * 수정이 남은 채로 창을 닫거나 새로 고치려 하면 브라우저가 한 번 물어봐요.
 *
 * 같은 이슈를 여러 탭에 열어도 서로 지우지 않아요: 이 탭에서 바꾼 것이 있을 때만 쓰고, 다른 탭이 쓴 것은 받아서 맞춰요.
 *
 * ponytail: 두 탭에서 0.3초 안에 함께 고치면 나중에 쓴 탭이 이긴다. 한 사람이 두 탭을 동시에 칠 일은 없다고 본다
 */
export function useDrafts(issueNumber: number): Drafts {
  const key: string = draftKey(REPOSITORY, issueNumber);
  const [drafts, setState] = useState<DraftSet>(() => parseDraftSet(read(key)));
  const [isSaveFailed, setIsSaveFailed] = useState<boolean>(false);
  const latest = useRef<DraftSet>(drafts);
  // 이 탭에서 바꾸고 아직 저장소에 쓰지 않은 것이 있는지. 보기만 한 탭이 떠나면서 옛 묶음으로 다른 탭의 수정을 덮지 않게 한다
  const isDirty = useRef<boolean>(false);
  const hasDrafts: boolean = Object.keys(drafts.files).length > 0;

  const setDrafts: Dispatch<SetStateAction<DraftSet>> = useCallback((action: SetStateAction<DraftSet>): void => {
    isDirty.current = true;
    setState(action);
  }, []);

  useEffect(() => {
    latest.current = drafts;
    if (!isDirty.current) {
      return;
    }
    const timer: number = window.setTimeout(() => {
      isDirty.current = false;
      setIsSaveFailed(!save(key, drafts));
    }, SAVE_DELAY_MS);
    return (): void => window.clearTimeout(timer);
  }, [key, drafts]);

  // 기다리던 저장을 창이 닫히거나 화면을 떠날 때 마저 쓴다
  useEffect(() => {
    const flush = (): void => {
      if (isDirty.current) {
        isDirty.current = false;
        save(key, latest.current);
      }
    };
    // 다른 탭이 이 이슈의 수정을 쓰면 받아들인다. 이 탭이 쓰려던 것이 있으면 이 탭의 것이 이긴다
    const sync = (event: StorageEvent): void => {
      if (event.storageArea === window.localStorage && event.key === key && !isDirty.current) {
        setState(parseDraftSet(event.newValue));
      }
    };
    window.addEventListener("pagehide", flush);
    window.addEventListener("storage", sync);
    return (): void => {
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("storage", sync);
      flush();
    };
  }, [key]);

  useEffect(() => {
    if (!hasDrafts) {
      return;
    }
    const warn = (event: BeforeUnloadEvent): void => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return (): void => window.removeEventListener("beforeunload", warn);
  }, [hasDrafts]);

  return { drafts: drafts, setDrafts: setDrafts, isSaveFailed: isSaveFailed };
}
