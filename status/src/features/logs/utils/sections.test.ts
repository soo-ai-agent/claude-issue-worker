import { describe, expect, it } from "vitest";

import type { LogLine } from "@/features/logs/types/logs";
import { logLines } from "@/features/logs/utils/logs";
import { splitSections, tidyRemoteLines } from "@/features/logs/utils/sections";

describe("tidyRemoteLines", () => {
  it("remote: 줄은 주소만 남기고 빈 줄과 안내 문구는 빼요", () => {
    const lines: LogLine[] = tidyRemoteLines(logLines([
      "remote: ",
      "remote: Create a pull request for 'claude/issue-9' on GitHub by visiting:",
      "remote:      https://github.com/o/r/pull/new/claude/issue-9",
      "remote:",
      "To https://github.com/o/r",
    ]));
    expect(lines.map((line: LogLine) => [line.number, line.text])).toEqual([
      [3, "https://github.com/o/r/pull/new/claude/issue-9"],
      [5, "To https://github.com/o/r"],
    ]);
    // 남은 주소 줄도 git 출력 구획에 함께 있어요
    expect(splitSections(lines).map((section) => section.title)).toEqual(["git 출력"]);
  });
});
