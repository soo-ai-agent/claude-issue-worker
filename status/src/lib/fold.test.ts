import { afterEach, describe, expect, it, vi } from "vitest";

import { loadFolded, saveFolded } from "@/lib/fold";

function stubStorage(storage: Partial<Storage>): void {
  vi.stubGlobal("window", { localStorage: storage });
}

afterEach((): void => {
  vi.unstubAllGlobals();
});

describe("loadFolded, saveFolded", (): void => {
  it("접으면 저장하고, 펴면 저장한 것을 지운다", (): void => {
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
    expect(loadFolded("menu")).toBe(false);
    saveFolded("menu", true);
    expect(loadFolded("menu")).toBe(true);
    expect(loadFolded("list")).toBe(false);
    saveFolded("menu", false);
    expect(saved.size).toBe(0);
  });

  it("저장소가 막혀 있어도 던지지 않고 펴진 것으로 본다", (): void => {
    const blocked = (): never => {
      throw new Error("blocked");
    };
    stubStorage({ getItem: blocked, setItem: blocked, removeItem: blocked });
    expect(loadFolded("menu")).toBe(false);
    expect((): void => saveFolded("menu", true)).not.toThrow();
    expect((): void => saveFolded("menu", false)).not.toThrow();
  });
});
