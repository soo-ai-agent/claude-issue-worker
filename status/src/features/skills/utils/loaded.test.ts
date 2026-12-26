import { describe, expect, it } from "vitest";

import { loadedOf } from "./loaded";

describe("loadedOf", () => {
  it("받은 값이 없으면 pending, 처음부터 실패했으면 error, 받았으면 success 다", () => {
    const error: Error = new Error("failed");
    expect(loadedOf(true, false, null, undefined)).toEqual({ status: "pending" });
    expect(loadedOf(false, true, error, undefined)).toEqual({ status: "error", error: error });
    expect(loadedOf(false, false, null, null)).toEqual({ status: "success", data: null });
  });

  it("다시 받기만 실패하면 마지막 값의 success 다", () => {
    expect(loadedOf(false, false, new Error("refetch"), ["a"])).toEqual({ status: "success", data: ["a"] });
  });
});
