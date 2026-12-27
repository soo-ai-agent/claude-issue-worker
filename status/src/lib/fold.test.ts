import { afterEach, describe, expect, it, vi } from "vitest";

import { loadFolded, saveFolded } from "@/lib/fold";

function stubStorage(storage: Partial<Storage>) {
  vi.stubGlobal("window", { localStorage: storage });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("loadFolded, saveFolded", () => {
  it("접으면 저장하고, 펴면 저장한 것을 지운다", () => {
    const saved = new Map<string, string>();
    stubStorage({
      getItem: (key) => saved.get(key) ?? null,
      setItem: (key, value) => {
        saved.set(key, value);
      },
      removeItem: (key) => {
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

  it("저장소가 막혀 있어도 던지지 않고 펴진 것으로 본다", () => {
    const blocked = (): never => {
      throw new Error("blocked");
    };
    stubStorage({ getItem: blocked, setItem: blocked, removeItem: blocked });
    expect(loadFolded("menu")).toBe(false);
    expect(() => saveFolded("menu", true)).not.toThrow();
    expect(() => saveFolded("menu", false)).not.toThrow();
  });
});
