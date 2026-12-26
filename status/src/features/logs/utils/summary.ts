import type { LogFact } from "@/features/logs/types/log-fact";
import type { LogSummary } from "@/features/logs/types/log-summary";
import { RoleKey } from "@/config/engine";
import { StatusTone } from "@/types/status-tone";

type LogDraft = Omit<LogSummary, "fromLog">;

// ponytail: 엔진이 찍는 문구를 찾으므로 엔진의 문구가 바뀌면 요약에서 조용히 빠진다
function findLastMatch(lines: readonly string[], pattern: RegExp): RegExpExecArray | null {
  for (let index: number = lines.length - 1; index >= 0; index -= 1) {
    const match: RegExpExecArray | null = pattern.exec(lines[index]);
    if (match !== null) {
      return match;
    }
  }
  return null;
}

function countMatches(lines: readonly string[], pattern: RegExp): number {
  return lines.filter((line: string): boolean => pattern.test(line)).length;
}

function getLastLine(lines: readonly string[]): string {
  return lines.findLast((line: string): boolean => line.trim() !== "")?.trim() ?? "";
}

function makeFact(label: string, value: string, tone: StatusTone): LogFact {
  return { label: label, value: value, tone: tone };
}

function makeToolErrorFact(lines: readonly string[]): LogFact {
  const count: number = countMatches(lines, /^⚠ 도구 오류/);
  return makeFact("도구 오류", `${count}번`, count === 0 ? StatusTone.OK : StatusTone.WAITING);
}

function makeVerdictFact(lines: readonly string[], goodVerdict: string): LogFact | null {
  const verdict: string | undefined = findLastMatch(lines, /^VERDICT:\s*(\S+)/)?.[1];
  if (verdict === undefined) {
    return null;
  }
  return makeFact("판정", verdict, verdict === goodVerdict ? StatusTone.OK : StatusTone.FAILED);
}

export function readCommitTitles(lines: readonly string[]): string[] {
  // ponytail: 실패한 git commit 도 세어서 커밋 수가 실제보다 많을 수 있다
  const pushedTitles: string[] = lines.flatMap((line: string): string | [] => /^커밋을 올렸어요: (.+)$/.exec(line)?.[1] ?? []);
  const claudeTitles: string[] = lines.flatMap((line: string): string | [] => /^→ Bash .*git commit .*-m "([^"]+)/.exec(line)?.[1] ?? []);
  return claudeTitles.length > pushedTitles.length ? claudeTitles : pushedTitles;
}

const SHORT_LENGTH: number = 28;

function makeShortText(text: string): string {
  const plain: string = text.replace(/[`*#]/g, "").replace(/\s+/g, " ").replace(/…$/, "").trim();
  return plain.length > SHORT_LENGTH ? `${plain.slice(0, SHORT_LENGTH).trimEnd()}…` : plain;
}

function makeWorkSummary(lines: readonly string[]): LogDraft {
  const commits: string[] = readCommitTitles(lines);
  const pullNumber: string | undefined = findLastMatch(lines, /^PR #(\d+) 생성됨/)?.[1];
  const isPushed: boolean = lines.some((line: string): boolean => /^To https?:\/\//.test(line));
  const hasPlan: boolean = lines.some((line: string): boolean => /^── (\d+\/\d+ )?계획/.test(line));
  const isPlanFailed: boolean = lines.some((line: string): boolean => line.startsWith("⚠ 계획을 세우지 못했어요"));
  const facts: LogFact[] = [
    makeFact("계획", isPlanFailed ? "못 세움" : hasPlan ? "세움" : "없음", isPlanFailed ? StatusTone.FAILED : hasPlan ? StatusTone.OK : StatusTone.IDLE),
    makeFact("커밋", commits.length === 0 ? "없음" : `${commits.length}개 · ${commits[commits.length - 1]}`, commits.length === 0 ? StatusTone.IDLE : StatusTone.OK),
    makeFact("PR", pullNumber !== undefined ? `#${pullNumber} 생성` : isPushed ? "기존 PR 갱신" : "없음", pullNumber !== undefined || isPushed ? StatusTone.OK : StatusTone.IDLE),
    makeFact("push", isPushed ? "올림" : "안 함", isPushed ? StatusTone.OK : StatusTone.IDLE),
    makeToolErrorFact(lines),
  ];
  let handoff: string = getLastLine(lines);
  if (lines.some((line: string): boolean => line.startsWith("테스터를 띄웠어요"))) {
    handoff = "테스터에게 넘겼어요";
  } else if (lines.some((line: string): boolean => /^변경 없음|변경 없음 \(/.test(line))) {
    handoff = "변경이 없어 넘기지 않았어요";
  } else if (pullNumber !== undefined || isPushed) {
    // 테스터가 없으면 엔진은 로그에 아무 줄도 남기지 않고 리뷰어를 띄운다
    handoff = "리뷰어에게 넘겼어요";
  }
  return { facts: facts, handoff: handoff };
}

function makeTestSummary(lines: readonly string[]): LogDraft {
  const passCount: string | undefined = findLastMatch(lines, /^ℹ pass (\d+)/)?.[1];
  const failCount: string | undefined = findLastMatch(lines, /^ℹ fail (\d+)/)?.[1];
  const exitCode: string | undefined = findLastMatch(lines, /^테스트 명령 종료 코드: (\d+)/)?.[1];
  const commit: string | undefined = findLastMatch(lines, /^- 커밋: `?([^`]+)`?/)?.[1]
    ?? findLastMatch(lines, /^\s+[0-9a-f]{7,}\.\.([0-9a-f]{7,})\s/)?.[1];
  const facts: LogFact[] = [
    makeVerdictFact(lines, "PASSED"),
    passCount === undefined && failCount === undefined
      ? null
      : makeFact("테스트", `통과 ${passCount ?? "?"} · 실패 ${failCount ?? "?"}`, failCount !== undefined && failCount !== "0" ? StatusTone.FAILED : StatusTone.OK),
    exitCode === undefined ? null : makeFact("종료 코드", exitCode, exitCode === "0" ? StatusTone.OK : StatusTone.FAILED),
    makeFact("테스트 커밋", commit ?? "없음", commit === undefined ? StatusTone.IDLE : StatusTone.OK),
  ].filter((found: LogFact | null): found is LogFact => found !== null);
  let handoff: string = getLastLine(lines);
  if (lines.some((line: string): boolean => line.includes("리뷰어를 띄웠어요"))) {
    handoff = "리뷰어에게 넘겼어요";
  } else if (lines.some((line: string): boolean => line.startsWith("재작업 트리거됨"))) {
    handoff = "일꾼에게 다시 맡겼어요";
  } else if (lines.some((line: string): boolean => line.startsWith("diff 없음"))) {
    handoff = "diff 가 없어 넘기지 않았어요";
  } else if (lines.some((line: string): boolean => /^⚠️|재작업을 띄우지 않아요/.test(line))) {
    handoff = "멈췄어요 — 사람이 봐야 해요";
  }
  return { facts: facts, handoff: handoff };
}

export function countFindings(lines: readonly string[]): number | null {
  const start: number = lines.findLastIndex((line: string): boolean => line.trim() === "## 지적");
  if (start === -1) {
    return null;
  }
  const end: number = lines.findIndex((line: string, index: number): boolean => index > start && line.startsWith("## "));
  const body: string[] = lines.slice(start + 1, end === -1 ? undefined : end).filter((line: string): boolean => line.trim() !== "");
  if (body[0]?.trim() === "없음") {
    return 0;
  }
  return body.filter((line: string): boolean => line.startsWith("- ")).length;
}

function makeReviewSummary(lines: readonly string[]): LogDraft {
  const verdict: LogFact | null = makeVerdictFact(lines, "APPROVED");
  const findings: number | null = countFindings(lines);
  const facts: LogFact[] = [
    verdict,
    findings === null ? null : makeFact("지적", `${findings}개`, findings === 0 ? StatusTone.OK : StatusTone.WAITING),
  ].filter((found: LogFact | null): found is LogFact => found !== null);
  let handoff: string = getLastLine(lines);
  if (lines.some((line: string): boolean => line.startsWith("재작업 트리거됨"))) {
    handoff = "일꾼에게 다시 맡겼어요";
  } else if (lines.some((line: string): boolean => line.includes("사람에게 넘김") || line.startsWith("⚠️"))) {
    handoff = "멈췄어요 — 사람이 봐야 해요";
  } else if (verdict?.value === "APPROVED") {
    handoff = "지켜보기에게 넘겼어요(CI 확인)";
  } else if (lines.some((line: string): boolean => line.startsWith("테스터가 먼저 돌아요"))) {
    handoff = "테스터가 먼저 돌아요";
  } else if (lines.some((line: string): boolean => line.startsWith("diff 없음"))) {
    handoff = "diff 가 없어 넘기지 않았어요";
  }
  return { facts: facts, handoff: handoff };
}

function makeDispatchSummary(lines: readonly string[]): LogDraft {
  const totalMatch: RegExpExecArray | null = findLastMatch(lines, /^검사 (\d+)건, 착수 (\d+)건, 질문 (\d+)건/);
  const started: string[] = lines.flatMap((line: string): string | [] => /^issue #(\d+):? 착수/.exec(line)?.[1] ?? []);
  const skippedCount: number = countMatches(lines, /건너뜀(?! — 완료 기준이 없어 질문)/);
  const startedCount: number = totalMatch === null ? started.length : Number(totalMatch[2]);
  const askedCount: number = totalMatch === null ? countMatches(lines, /질문했어요/) : Number(totalMatch[3]);
  const facts: LogFact[] = [
    ...(totalMatch === null ? [] : [makeFact("검사", `${totalMatch[1]}건`, StatusTone.IDLE)]),
    makeFact("착수", `${startedCount}건`, startedCount > 0 ? StatusTone.OK : StatusTone.IDLE),
    makeFact("건너뜀", `${skippedCount}건`, StatusTone.IDLE),
    makeFact("질문", `${askedCount}건`, StatusTone.IDLE),
  ];
  const parts: string[] = [
    started.length > 0 && started.length <= 2 ? `이슈 ${started.map((number: string): string => `#${number}`).join(", ")} 착수` : startedCount > 0 ? `착수 ${startedCount}건` : "",
    skippedCount > 0 ? `건너뜀 ${skippedCount}건` : "",
    askedCount > 0 ? `질문 ${askedCount}건` : "",
  ].filter((part: string): boolean => part !== "");
  const handoff: string = parts.length > 0
    ? parts.join(" · ")
    : totalMatch !== null || lines.some((line: string): boolean => /이슈 \d+개를 봐요/.test(line)) ? "맡을 이슈 없음" : getLastLine(lines);
  return { facts: facts, handoff: handoff };
}

function makeWatchSummary(lines: readonly string[]): LogDraft {
  const ciResults: string[] = lines.flatMap((line: string): string[] => {
    const match: RegExpExecArray | null = /^PR #(\d+):? CI (\w+)/.exec(line);
    return match === null ? [] : [`#${match[1]} ${match[2]}`];
  });
  const passedGates: number = countMatches(lines, /관문 ✓/);
  const failedGates: number = countMatches(lines, /관문 ✗/);
  const facts: LogFact[] = [
    ...(ciResults.length === 0 ? [] : [makeFact("CI", ciResults.join(", "), ciResults.some((text: string): boolean => text.endsWith("failure")) ? StatusTone.FAILED : ciResults.every((text: string): boolean => text.endsWith("success")) ? StatusTone.OK : StatusTone.WAITING)]),
    ...(passedGates + failedGates === 0 ? [] : [makeFact("관문", `✓ ${passedGates} · ✗ ${failedGates}`, failedGates === 0 ? StatusTone.OK : StatusTone.WAITING)]),
  ];
  const action: string | undefined = findLastMatch(lines, /(병합했어요|claude-passed 를 붙여요|고치기 요청|멈춤|다시 돌렸어요|기다려요|다음에 봐요)/)?.input;
  if (action !== undefined) {
    facts.push(makeFact("마지막 조치", action.replace(/^⚠?\s*(PR )?#\d+: /, ""), /멈춤|못했어요/.test(action) ? StatusTone.FAILED : StatusTone.OK));
  }
  const watching: RegExpExecArray | null = findLastMatch(lines, /^한도 라벨 (\d+)건, CI 대기\S* (\d+)건을 봐요/);
  const pullName: string = action === undefined ? "" : `PR #${/#(\d+)/.exec(action)?.[1] ?? "?"}`;
  let handoff: string = getLastLine(lines);
  if (action === undefined) {
    if (ciResults.length > 0) {
      handoff = `CI 확인 · ${ciResults.join(", ")}`;
    } else if (watching !== null) {
      handoff = watching[1] === "0" && watching[2] === "0" ? "CI 대기 없음" : `한도 라벨 ${watching[1]}건 · CI 대기 ${watching[2]}건`;
    }
  } else if (action.includes("병합했어요")) {
    handoff = `${pullName} 병합함`;
  } else if (action.includes("고치기 요청")) {
    handoff = `${pullName} → 일꾼에게(CI 고치기)`;
  } else if (action.includes("claude-passed") || action.includes("멈춤")) {
    handoff = `${pullName} → 사람에게(병합 결정)`;
  } else if (action.includes("다시 돌렸어요")) {
    handoff = `${pullName} CI 다시 돌림`;
  } else {
    handoff = `${pullName} CI 기다림`;
  }
  return { facts: facts, handoff: handoff };
}

function makeCleanupSummary(lines: readonly string[]): LogDraft {
  const closedCount: number = countMatches(lines, /닫았어요|지웠어요/);
  const keptCount: number = countMatches(lines, /그대로 둬요|건너뜀/);
  const facts: LogFact[] = lines.length === 0
    ? []
    : [makeFact("닫음", `${closedCount}개`, closedCount > 0 ? StatusTone.OK : StatusTone.IDLE), makeFact("그대로 둠", `${keptCount}개`, StatusTone.IDLE)];
  const doneTexts: string[] = lines.flatMap((line: string): string[] => {
    const match: RegExpExecArray | null = /^(issue|PR) #(\d+).*(닫았어요|지웠어요)/.exec(line);
    return match === null ? [] : [`${match[1] === "issue" ? "이슈" : "PR"} #${match[2]} ${match[3] === "닫았어요" ? "닫음" : "지움"}`];
  });
  let handoff: string = "정리할 것 없음";
  if (doneTexts.length > 0) {
    handoff = doneTexts.length <= 2 ? doneTexts.join(" · ") : `${doneTexts.length}개 정리함`;
  } else if (closedCount > 0) {
    handoff = `${closedCount}개 정리함`;
  } else if (lines.some((line: string): boolean => line.startsWith("⚠"))) {
    handoff = getLastLine(lines);
  }
  return { facts: facts, handoff: handoff };
}

const NOISE_LINE_PATTERN: RegExp = /^(remote:|To https?:\/\/|\s|branch '|✅ 완료|── )/;

function makeClaudeSummary(lines: readonly string[]): LogDraft {
  const commits: string[] = readCommitTitles(lines);
  const said: string | undefined = findLastMatch(lines, /^💬 (.+)$/)?.[1];
  const parts: string[] = [commits.length > 0 ? `커밋 ${commits.length}개` : "", said === undefined ? "" : makeShortText(said)]
    .filter((part: string): boolean => part !== "");
  return {
    facts: [
      makeFact("Claude 호출", `${countMatches(lines, /^✅ 완료/)}번`, StatusTone.IDLE),
      makeFact("도구 호출", `${countMatches(lines, /^→ /)}번`, StatusTone.IDLE),
      ...(commits.length === 0 ? [] : [makeFact("커밋", `${commits.length}개 · ${commits[commits.length - 1]}`, StatusTone.OK)]),
      makeToolErrorFact(lines),
    ],
    handoff: parts.length > 0 ? parts.join(" · ") : getLastLine(lines.filter((line: string): boolean => !NOISE_LINE_PATTERN.test(line))),
  };
}

type SummaryMaker = (lines: readonly string[]) => LogDraft;

const SUMMARY_MAKERS: Record<RoleKey, SummaryMaker> = {
  [RoleKey.WORK]: makeWorkSummary,
  [RoleKey.TEST]: makeTestSummary,
  [RoleKey.REVIEW]: makeReviewSummary,
  [RoleKey.DISPATCH]: makeDispatchSummary,
  [RoleKey.WATCH]: makeWatchSummary,
  [RoleKey.CLEANUP]: makeCleanupSummary,
  [RoleKey.EVAL]: makeClaudeSummary,
  [RoleKey.WORKSPACE]: makeClaudeSummary,
};

export function makeLogSummary(role: string, lines: readonly string[]): LogSummary {
  const makeSummary: SummaryMaker = SUMMARY_MAKERS[role as RoleKey] ?? makeClaudeSummary;
  const summary: LogDraft = makeSummary(lines);
  return { ...summary, fromLog: summary.handoff !== "" && summary.handoff === getLastLine(lines) };
}

export function readIssueNumbers(lines: readonly string[]): number[] {
  const numbers: number[] = lines.flatMap((line: string): number[] => {
    const found: string | undefined = /건너뜀|그대로 둬요/.test(line) ? undefined : /(?:^issue|이슈) #(\d+)/.exec(line)?.[1];
    return found === undefined ? [] : [Number(found)];
  });
  return [...new Set(numbers)].sort((left: number, right: number): number => left - right);
}

const PERIODIC_ROLE_KEYS: readonly string[] = [RoleKey.DISPATCH, RoleKey.WATCH, RoleKey.CLEANUP];

export function pickSummaryFiles<T extends { readonly role: string }>(files: readonly T[], max: number, periodicMax: number): T[] {
  return [
    ...files.filter((file: T): boolean => !PERIODIC_ROLE_KEYS.includes(file.role)).slice(0, max),
    ...files.filter((file: T): boolean => PERIODIC_ROLE_KEYS.includes(file.role)).slice(0, periodicMax),
  ];
}
