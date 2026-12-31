import { afterEach, describe, expect, it, vi } from "vitest";

import { isRepositoryDraftKey } from "@/features/editor/utils/drafts";
import { getWritingKey, loadStoredText, saveStoredText } from "@/lib/storage";
import { loadToken } from "@/lib/token";

function stubStorage(storage: Partial<Storage>): void {
  vi.stubGlobal("window", { localStorage: storage });
}

afterEach((): void => {
  vi.unstubAllGlobals();
});

describe("loadStoredText, saveStoredText", (): void => {
  it("쓰던 글을 저장해 두었다 읽고, 빈 글이면 저장한 것을 지운다", (): void => {
    const saved: Map<string, string> = new Map<string, string>();
    stubStorage({
      getItem: (key: string): string | null => saved.get(key) ?? null,
      setItem: (key: string, value: string): void => {
        saved.set(key, value);
      },
      removeItem: (key: string): void => {
        saved.delete(key);
      },
    });
    expect(loadStoredText("prompt")).toBe("");
    saveStoredText("prompt", "README 고쳐 줘");
    expect(loadStoredText("prompt")).toBe("README 고쳐 줘");
    saveStoredText("prompt", "");
    expect(saved.size).toBe(0);
  });

  it("저장소가 막혀 있어도 던지지 않고 빈 글로 본다", (): void => {
    const blocked = (): never => {
      throw new Error("blocked");
    };
    stubStorage({ getItem: blocked, setItem: blocked, removeItem: blocked });
    expect(loadStoredText("prompt")).toBe("");
    expect(loadToken()).toBe("");
    expect((): void => saveStoredText("prompt", "글")).not.toThrow();
    expect((): void => saveStoredText("prompt", "")).not.toThrow();
  });
});

describe("getWritingKey", (): void => {
  it("토큰을 지울 때 이 저장소의 수정과 함께 지워지는 열쇠를 만든다", (): void => {
    expect(getWritingKey("o/r", "issue-edit:12")).toBe("claude-dashboard:drafts:o/r:issue-edit:12");
    expect(isRepositoryDraftKey("o/r", getWritingKey("o/r", "workspace-prompt:web"))).toBe(true);
    expect(isRepositoryDraftKey("o/r", getWritingKey("o/r2", "workspace-prompt:web"))).toBe(false);
  });
});
