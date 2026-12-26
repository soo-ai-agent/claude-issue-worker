import { describe, expect, it } from "vitest";

import { FieldKind } from "@/features/settings/types/field-kind";
import type { SettingField } from "@/features/settings/types/setting-field";

import { getPlaceholder, type SettingRow, makeSettingRows } from "./setting-row";

const COUNT: SettingField = {
  name: "COUNT",
  label: "횟수",
  kind: FieldKind.NUMBER,
  defaultValue: "3",
  check: (value: string): string | null => (value === "0" ? "1 이상이어야 해요." : null),
};

describe("makeSettingRows", () => {
  it("고친 값을 먼저 보이고, 바뀐 칸만 검사한다", () => {
    const [row]: SettingRow[] = makeSettingRows([COUNT], { COUNT: "0" }, { COUNT: "5" }, { COUNT: "0" });
    expect(row).toMatchObject({ value: "0", problem: "1 이상이어야 해요.", isOpen: true, hasDefaultNote: true });
    expect(makeSettingRows([COUNT], {}, { COUNT: "0" }, {})[0].problem).toBeNull();
  });

  it("비어 있는 칸은 기본값을 흐린 글로만 알리고 접어 둔다", () => {
    expect(makeSettingRows([COUNT], {}, {}, {})[0]).toMatchObject({ value: "", isOpen: false, hasDefaultNote: false });
    expect(getPlaceholder(COUNT)).toBe("기본 3");
  });
});
