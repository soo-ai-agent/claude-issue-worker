import type { ParsedLog } from "@/features/logs/utils/logs";
import type { LogLine } from "@/features/logs/types/log-line";
import { expect, test } from "vitest";

import { RoleKey } from "@/config/engine";

import { filterLines, makeLatestLogMap, makeLogLines, parseLog, parseRunKey, parseTarget, readRunId, makeSizeText } from "./logs";
import type { LogFile } from "@/types/log-file";

test("실행 id 마다 가장 나중 시도의 로그를 고른다", (): void => {
  const files: LogFile[] = [
    { role: RoleKey.TEST, runId: 200, attempt: 2, hasJsonl: false, logBytes: 5 },
    { role: RoleKey.TEST, runId: 200, attempt: 1, hasJsonl: false, logBytes: 3 },
  ];
  expect(makeLatestLogMap(files).get(200)?.attempt).toBe(2);
});

test("실행 주소 조각을 읽는다", (): void => {
  expect(parseRunKey("123-2")).toEqual({ runId: 123, attempt: 2 });
  expect(parseRunKey("123")).toBeNull();
});

test("머리말을 떼어 읽는다", (): void => {
  const text: string = ["# claude-log role=work run=42 attempt=1 target=issue#5 status=failure started=2026-01-01T00:00:00Z finished=2026-01-01T00:05:00Z", "첫 줄", "❌ 실패", ""].join("\n");
  const { header, lines }: ParsedLog = parseLog(text);
  expect(header).toEqual({
    role: "work",
    runId: 42,
    attempt: 1,
    target: "issue#5",
    issue: null,
    status: "failure",
    started: "2026-01-01T00:00:00Z",
    finished: "2026-01-01T00:05:00Z",
    doneText: null,
  });
  const withDid: ParsedLog = parseLog("# claude-log role=test run=1 attempt=1 target=pr#36 issue=35 status=success started=a finished=b did=테스트를 쓰고 돌려 통과시켰어요. status=x 는 글이에요");
  expect(withDid.header).toMatchObject({
    status: "success",
    finished: "b",
    issue: 35,
    doneText: "테스트를 쓰고 돌려 통과시켰어요. status=x 는 글이에요",
  });
  expect(lines).toEqual(["첫 줄", "❌ 실패"]);
  expect(parseLog("# claude-log role=dispatch run=1 attempt=1 target=- status=success started=a finished=b").header?.target).toBeNull();
  expect(parseLog("# claude-log role=dispatch run=1 attempt=1 target=- status=success started=a finished=b").header?.issue).toBeNull();
  const issueOf = (field: string): number | null | undefined => parseLog(`# claude-log role=test run=1 attempt=1 target=pr#18${field} status=success started=a finished=b`).header?.issue;
  expect(issueOf(" issue=17")).toBe(17);
  expect(issueOf("")).toBeNull();
  for (const bad of ["x7", "0", "007", "-3", "1.5", "1e3", "99999999999999999999999"]) {
    expect(issueOf(` issue=${bad}`)).toBeNull();
  }
  expect(parseLog("그냥 줄").header).toBeNull();
});

test("오류 줄을 가리고 찾는 말과 오류만 보기로 거른다", (): void => {
  const lines: LogLine[] = makeLogLines(["ok", "⚠️ 멈춤", "TypeError: x", "fatal: no repo", "테스트 실패", "done error-free?", "- `npm test`: 11개 중 11개 통과, 실패 0.", "## 실패 원인", "0 errors"]);
  expect(lines.filter((line: LogLine): boolean => line.isError).map((line: LogLine): number => line.number)).toEqual([2, 3, 4, 5, 6]);
  expect(filterLines(lines, "", true).length).toBe(5);
  expect(filterLines(lines, "FATAL", false).map((line: LogLine): number => line.number)).toEqual([4]);
  expect(filterLines(lines, "ok", true)).toEqual([]);
  expect(filterLines(lines, "  ", false).length).toBe(9);
  expect(makeLogLines(["✔ 음수는 RangeError 를 던진다 (0.1ms)"])[0].isError).toBe(false);
});

test("실패가 없다는 줄과 표 머리말은 오류로 세지 않는다", (): void => {
  const lines: LogLine[] = makeLogLines([
    "| `npm test` | 성공. 27개 통과, 0개 실패 |",
    "없음. 실행한 테스트에서는 실패가 없었어요.",
    "| 사례 | 실패한 채점 |",
    "|---|---:|",
    "| a | 실패한 채점 3개 |",
    "10개 실패",
    "테스터가 통과/실패를 판정하지 못했어요",
  ]);
  expect(lines.filter((line: LogLine): boolean => line.isError).map((line: LogLine): number => line.number)).toEqual([5, 6, 7]);
  expect(makeLogLines(["❌ 3개 실패", "| - |", "| a | ❌ 실패 |", "| - | - |"]).map((line: LogLine): boolean => line.isError)).toEqual([true, false, true, false]);
});

test("대상과 실행 id 를 읽는다", (): void => {
  expect(parseTarget("issue#5")).toEqual({ kind: "issue", number: 5 });
  expect(parseTarget("Claude test PR #10")).toEqual({ kind: "pr", number: 10 });
  expect(parseTarget("-")).toBeNull();
  expect(readRunId("## 🧪 통과\n<!-- claude-run:77 -->")).toBe(77);
  expect(readRunId("https://github.com/o/r/actions/runs/88")).toBe(88);
  expect(readRunId(null)).toBeNull();
  expect(readRunId("보고\n\n## 바뀐 코드\n\n+<!-- claude-run:5 -->\n+/actions/runs/6")).toBeNull();
  expect(readRunId("출력 https://github.com/o/r/actions/runs/1\n<!-- claude-run:2 -->")).toBe(2);
  expect(makeSizeText(2048)).toBe("2.0 KB");
});

test("색 코드와 진행 표시 \\r 를 지운다", (): void => {
  expect(parseLog("\x1b[32mok\x1b[0m\r\n10%\r50%\r100%\nend").lines).toEqual(["ok", "100%", "end"]);
});
