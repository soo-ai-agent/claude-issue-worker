import { describe, expect, it } from "vitest";

import { makeLoaded } from "./loaded";

describe("makeLoaded", () => {
  it("받은 값이 없으면 pending, 처음부터 실패했으면 error, 받았으면 success 다", () => {
    const error = new Error("failed");
    expect(
      makeLoaded({ isPending: true, isLoadingError: false, error: null, data: undefined }),
    ).toEqual({ status: "pending" });
    expect(makeLoaded({ isPending: false, isLoadingError: true, error, data: undefined })).toEqual({
      status: "error",
      error,
    });
    expect(
      makeLoaded({ isPending: false, isLoadingError: false, error: null, data: null }),
    ).toEqual({ status: "success", data: null });
  });

  it("다시 받기만 실패하면 마지막 값의 success 다", () => {
    expect(
      makeLoaded({
        isPending: false,
        isLoadingError: false,
        error: new Error("refetch"),
        data: ["a"],
      }),
    ).toEqual({
      status: "success",
      data: ["a"],
    });
  });
});
