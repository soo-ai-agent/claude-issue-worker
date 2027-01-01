import type { SkillTextParts } from "@/features/skills/utils/skill-text";
import { describe, expect, it } from "vitest";

import { joinSkillText, splitSkillText } from "./skill-text";

describe("splitSkillText", (): void => {
  it("머리말과 본문으로 가르고, 둘을 이으면 원문이다", (): void => {
    const text: string = "---\nname: a\n---\n\n# 본문\n";
    const parts: SkillTextParts = splitSkillText(text);
    expect(parts.head.startsWith("---\nname: a\n---")).toBe(true);
    expect(joinSkillText(parts.head, parts.body)).toBe(text);
  });

  it("머리말이 없는 파일은 head 가 빈 글자다", (): void => {
    expect(splitSkillText("# 본문\n")).toEqual({ head: "", body: "# 본문\n" });
  });
});

describe("joinSkillText", (): void => {
  it("머리말 끝의 줄바꿈이 지워졌으면 다시 붙인다", (): void => {
    expect(joinSkillText("---\nname: a\n---", "본문")).toBe("---\nname: a\n---\n본문");
    expect(joinSkillText("", "본문")).toBe("본문");
  });

  it("본문이 비었으면 머리말 끝에 줄바꿈을 붙이지 않는다", (): void => {
    expect(joinSkillText("---\nname: a\n---", "")).toBe("---\nname: a\n---");
  });
});
