import { describe, expect, it } from "vitest";

import { getChangedSettings } from "./setting-changes";

describe("getChangedSettings", () => {
  it("저장된 값과 다른 칸만 남긴다. 저장된 적 없는 칸은 빈 글자와 견준다", () => {
    expect(getChangedSettings({ A: "1", B: "2", C: "" }, { A: "1", B: "0" })).toEqual({ B: "2" });
  });
});
