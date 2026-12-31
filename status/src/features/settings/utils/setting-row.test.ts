import { describe, expect, it } from "vitest";

import { getChangedSettings, getPlaceholder, makeSettingRows } from "./setting-row";
import { FieldKind } from "@/features/settings/types/field-kind";
import type { SettingField } from "@/features/settings/types/setting-field";

const COUNT: SettingField = {
  name: "COUNT",
  label: "횟수",
  kind: FieldKind.NUMBER,
  engineDefaultText: "3",
  check: (value: string): "1 이상이어야 해요." | null => (value === "0" ? "1 이상이어야 해요." : null),
};

describe("getChangedSettings", (): void => {
  it("저장된 값과 다른 칸만 남긴다. 저장된 적 없는 칸은 빈 글자와 견준다", (): void => {
    expect(getChangedSettings({ A: "1", B: "2", C: "" }, { A: "1", B: "0" })).toEqual({ B: "2" });
  });
});

describe("makeSettingRows", (): void => {
  it("고친 값을 먼저 보이고, 바뀐 칸만 검사한다", (): void => {
    const [row] = makeSettingRows([COUNT], { COUNT: "0" }, { COUNT: "5" }, { COUNT: "0" });
    expect(row).toMatchObject({
      value: "0",
      problem: "1 이상이어야 해요.",
      isOpen: true,
      hasDefaultNote: true,
    });
    expect(makeSettingRows([COUNT], {}, { COUNT: "0" }, {})[0].problem).toBeNull();
  });

  it("비어 있는 칸은 기본값을 흐린 글로만 알리고 접어 둔다", (): void => {
    expect(makeSettingRows([COUNT], {}, {}, {})[0]).toMatchObject({
      value: "",
      isOpen: false,
      hasDefaultNote: false,
    });
    expect(getPlaceholder(COUNT)).toBe("기본 3");
  });
});
