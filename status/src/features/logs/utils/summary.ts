import type { LogFact } from "@/features/logs/types/log-fact";
import type { LogSummary } from "@/features/logs/types/log-summary";
import { RoleKey } from "@/config/engine";
import { StatusTone } from "@/types/status-tone";

type LogDraft = Omit<LogSummary, "fromLog">;

// ponytail: 엔진이 찍는 문구를 찾으므로 엔진의 문구가 바뀌면 요약에서 조용히 빠진다
function lastMatch(lines: readonly string[], pattern: RegExp): RegExpExecArray | null {
  for (let index: number = lines.length - 1; index >= 0; index -= 1) {
    const match: RegExpExecArray | null = pattern.exec(lines[index]);
    if (match !== null) {
      return match;
    }
  }
  return null;
}

function countOf(lines: readonly string[], pattern: RegExp): number {
  return lines.filter((line: string): boolean => pattern.test(line)).length;
}

function lastLine(lines: readonly string[]): string {
  return lines.findLast((line: string): boolean => line.trim() !== "")?.trim() ?? "";
}

function fact(label: string, value: string, tone: StatusTone): LogFact {
  return { label: label, value: value, tone: tone };
}

function toolErrorFact(lines: readonly string[]): LogFact {
  const count: number = countOf(lines, /^⚠ 도구 오류/);
  return fact("도구 오류", `${count}번`, count === 0 ? StatusTone.OK : StatusTone.WAITING);
}

function verdictFact(lines: readonly string[], good: string): LogFact | null {
  const verdict: string | undefined = lastMatch(lines, /^VERDICT:\s*(\S+)/)?.[1];
  if (verdict === undefined) {
    return null;
  }
  return fact("판정", verdict, verdict === good ? StatusTone.OK : StatusTone.FAILED);
}

export function commitsOf(lines: readonly string[]): string[] {
  // ponytail: 실패한 git commit 도 세어서 커밋 수가 실제보다 많을 수 있다
  const announced: string[] = lines.flatMap((line: string): string | [] => /^커밋을 올렸어요: (.+)$/.exec(line)?.[1] ?? []);
  const called: string[] = lines.flatMap((line: string): string | [] => /^→ Bash .*git commit .*-m "([^"]+)/.exec(line)?.[1] ?? []);
  return called.length > announced.length ? called : announced;
}

const SHORT_LENGTH: number = 28;

function shortText(text: string): string {
  const plain: string = text.replace(/[`*#]/g, "").replace(/\s+/g, " ").replace(/…$/, "").trim();
  return plain.length > SHORT_LENGTH ? `${plain.slice(0, SHORT_LENGTH).trimEnd()}…` : plain;
}

function summarizeWork(lines: readonly string[]): LogDraft {
  const commits: string[] = commitsOf(lines);
  const pr: string | undefined = lastMatch(lines, /^PR #(\d+) 생성됨/)?.[1];
  const pushed: boolean = lines.some((line: string): boolean => /^To https?:\/\//.test(line));
  const planned: boolean = lines.some((line: string): boolean => /^── (\d+\/\d+ )?계획/.test(line));
  const planFailed: boolean = lines.some((line: string): boolean => line.startsWith("⚠ 계획을 세우지 못했어요"));
  const facts: LogFact[] = [
    fact("계획", planFailed ? "못 세움" : planned ? "세움" : "없음", planFailed ? StatusTone.FAILED : planned ? StatusTone.OK : StatusTone.IDLE),
    fact("커밋", commits.length === 0 ? "없음" : `${commits.length}개 · ${commits[commits.length - 1]}`, commits.length === 0 ? StatusTone.IDLE : StatusTone.OK),
    fact("PR", pr !== undefined ? `#${pr} 생성` : pushed ? "기존 PR 갱신" : "없음", pr !== undefined || pushed ? StatusTone.OK : StatusTone.IDLE),
    fact("push", pushed ? "올림" : "안 함", pushed ? StatusTone.OK : StatusTone.IDLE),
    toolErrorFact(lines),
  ];
  let handoff: string = lastLine(lines);
  if (lines.some((line: string): boolean => line.startsWith("테스터를 띄웠어요"))) {
    handoff = "테스터에게 넘겼어요";
  } else if (lines.some((line: string): boolean => /^변경 없음|변경 없음 \(/.test(line))) {
    handoff = "변경이 없어 넘기지 않았어요";
  } else if (pr !== undefined || pushed) {
    // 테스터가 없으면 엔진은 로그에 아무 줄도 남기지 않고 리뷰어를 띄운다
    handoff = "리뷰어에게 넘겼어요";
  }
  return { facts: facts, handoff: handoff };
}

function summarizeTest(lines: readonly string[]): LogDraft {
  const pass: string | undefined = lastMatch(lines, /^ℹ pass (\d+)/)?.[1];
  const fail: string | undefined = lastMatch(lines, /^ℹ fail (\d+)/)?.[1];
  const exitCode: string | undefined = lastMatch(lines, /^테스트 명령 종료 코드: (\d+)/)?.[1];
  const commit: string | undefined = lastMatch(lines, /^- 커밋: `?([^`]+)`?/)?.[1]
    ?? lastMatch(lines, /^\s+[0-9a-f]{7,}\.\.([0-9a-f]{7,})\s/)?.[1];
  const facts: LogFact[] = [
    verdictFact(lines, "PASSED"),
    pass === undefined && fail === undefined
      ? null
      : fact("테스트", `통과 ${pass ?? "?"} · 실패 ${fail ?? "?"}`, fail !== undefined && fail !== "0" ? StatusTone.FAILED : StatusTone.OK),
    exitCode === undefined ? null : fact("종료 코드", exitCode, exitCode === "0" ? StatusTone.OK : StatusTone.FAILED),
    fact("테스트 커밋", commit ?? "없음", commit === undefined ? StatusTone.IDLE : StatusTone.OK),
  ].filter((found: LogFact | null): found is LogFact => found !== null);
  let handoff: string = lastLine(lines);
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

function summarizeReview(lines: readonly string[]): LogDraft {
  const verdict: LogFact | null = verdictFact(lines, "APPROVED");
  const findings: number | null = countFindings(lines);
  const facts: LogFact[] = [
    verdict,
    findings === null ? null : fact("지적", `${findings}개`, findings === 0 ? StatusTone.OK : StatusTone.WAITING),
  ].filter((found: LogFact | null): found is LogFact => found !== null);
  let handoff: string = lastLine(lines);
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

function summarizeDispatch(lines: readonly string[]): LogDraft {
  const total: RegExpExecArray | null = lastMatch(lines, /^검사 (\d+)건, 착수 (\d+)건, 질문 (\d+)건/);
  const started: string[] = lines.flatMap((line: string): string | [] => /^issue #(\d+):? 착수/.exec(line)?.[1] ?? []);
  const skipped: number = countOf(lines, /건너뜀(?! — 완료 기준이 없어 질문)/);
  const startedCount: number = total === null ? started.length : Number(total[2]);
  const asked: number = total === null ? countOf(lines, /질문했어요/) : Number(total[3]);
  const facts: LogFact[] = [
    ...(total === null ? [] : [fact("검사", `${total[1]}건`, StatusTone.IDLE)]),
    fact("착수", `${startedCount}건`, startedCount > 0 ? StatusTone.OK : StatusTone.IDLE),
    fact("건너뜀", `${skipped}건`, StatusTone.IDLE),
    fact("질문", `${asked}건`, StatusTone.IDLE),
  ];
  const parts: string[] = [
    started.length > 0 && started.length <= 2 ? `이슈 ${started.map((number: string): string => `#${number}`).join(", ")} 착수` : startedCount > 0 ? `착수 ${startedCount}건` : "",
    skipped > 0 ? `건너뜀 ${skipped}건` : "",
    asked > 0 ? `질문 ${asked}건` : "",
  ].filter((part: string): boolean => part !== "");
  const handoff: string = parts.length > 0
    ? parts.join(" · ")
    : total !== null || lines.some((line: string): boolean => /이슈 \d+개를 봐요/.test(line)) ? "맡을 이슈 없음" : lastLine(lines);
  return { facts: facts, handoff: handoff };
}

function summarizeWatch(lines: readonly string[]): LogDraft {
  const ci: string[] = lines.flatMap((line: string): string[] => {
    const match: RegExpExecArray | null = /^PR #(\d+):? CI (\w+)/.exec(line);
    return match === null ? [] : [`#${match[1]} ${match[2]}`];
  });
  const passedGates: number = countOf(lines, /관문 ✓/);
  const failedGates: number = countOf(lines, /관문 ✗/);
  const facts: LogFact[] = [
    ...(ci.length === 0 ? [] : [fact("CI", ci.join(", "), ci.some((text: string): boolean => text.endsWith("failure")) ? StatusTone.FAILED : ci.every((text: string): boolean => text.endsWith("success")) ? StatusTone.OK : StatusTone.WAITING)]),
    ...(passedGates + failedGates === 0 ? [] : [fact("관문", `✓ ${passedGates} · ✗ ${failedGates}`, failedGates === 0 ? StatusTone.OK : StatusTone.WAITING)]),
  ];
  const action: string | undefined = lastMatch(lines, /(병합했어요|claude-passed 를 붙여요|고치기 요청|멈춤|다시 돌렸어요|기다려요|다음에 봐요)/)?.input;
  if (action !== undefined) {
    facts.push(fact("마지막 조치", action.replace(/^⚠?\s*(PR )?#\d+: /, ""), /멈춤|못했어요/.test(action) ? StatusTone.FAILED : StatusTone.OK));
  }
  const watching: RegExpExecArray | null = lastMatch(lines, /^한도 라벨 (\d+)건, CI 대기\S* (\d+)건을 봐요/);
  const pr: string = action === undefined ? "" : `PR #${/#(\d+)/.exec(action)?.[1] ?? "?"}`;
  let handoff: string = lastLine(lines);
  if (action === undefined) {
    if (ci.length > 0) {
      handoff = `CI 확인 · ${ci.join(", ")}`;
    } else if (watching !== null) {
      handoff = watching[1] === "0" && watching[2] === "0" ? "CI 대기 없음" : `한도 라벨 ${watching[1]}건 · CI 대기 ${watching[2]}건`;
    }
  } else if (action.includes("병합했어요")) {
    handoff = `${pr} 병합함`;
  } else if (action.includes("고치기 요청")) {
    handoff = `${pr} → 일꾼에게(CI 고치기)`;
  } else if (action.includes("claude-passed") || action.includes("멈춤")) {
    handoff = `${pr} → 사람에게(병합 결정)`;
  } else if (action.includes("다시 돌렸어요")) {
    handoff = `${pr} CI 다시 돌림`;
  } else {
    handoff = `${pr} CI 기다림`;
  }
  return { facts: facts, handoff: handoff };
}

function summarizeCleanup(lines: readonly string[]): LogDraft {
  const closed: number = countOf(lines, /닫았어요|지웠어요/);
  const kept: number = countOf(lines, /그대로 둬요|건너뜀/);
  const facts: LogFact[] = lines.length === 0
    ? []
    : [fact("닫음", `${closed}개`, closed > 0 ? StatusTone.OK : StatusTone.IDLE), fact("그대로 둠", `${kept}개`, StatusTone.IDLE)];
  const done: string[] = lines.flatMap((line: string): string[] => {
    const match: RegExpExecArray | null = /^(issue|PR) #(\d+).*(닫았어요|지웠어요)/.exec(line);
    return match === null ? [] : [`${match[1] === "issue" ? "이슈" : "PR"} #${match[2]} ${match[3] === "닫았어요" ? "닫음" : "지움"}`];
  });
  let handoff: string = "정리할 것 없음";
  if (done.length > 0) {
    handoff = done.length <= 2 ? done.join(" · ") : `${done.length}개 정리함`;
  } else if (closed > 0) {
    handoff = `${closed}개 정리함`;
  } else if (lines.some((line: string): boolean => line.startsWith("⚠"))) {
    handoff = lastLine(lines);
  }
  return { facts: facts, handoff: handoff };
}

const NOISE: RegExp = /^(remote:|To https?:\/\/|\s|branch '|✅ 완료|── )/;

function summarizeClaude(lines: readonly string[]): LogDraft {
  const commits: string[] = commitsOf(lines);
  const said: string | undefined = lastMatch(lines, /^💬 (.+)$/)?.[1];
  const parts: string[] = [commits.length > 0 ? `커밋 ${commits.length}개` : "", said === undefined ? "" : shortText(said)]
    .filter((part: string): boolean => part !== "");
  return {
    facts: [
      fact("Claude 호출", `${countOf(lines, /^✅ 완료/)}번`, StatusTone.IDLE),
      fact("도구 호출", `${countOf(lines, /^→ /)}번`, StatusTone.IDLE),
      ...(commits.length === 0 ? [] : [fact("커밋", `${commits.length}개 · ${commits[commits.length - 1]}`, StatusTone.OK)]),
      toolErrorFact(lines),
    ],
    handoff: parts.length > 0 ? parts.join(" · ") : lastLine(lines.filter((line: string): boolean => !NOISE.test(line))),
  };
}

type Summarizer = (lines: readonly string[]) => LogDraft;

const SUMMARIZERS: Record<RoleKey, Summarizer> = {
  [RoleKey.WORK]: summarizeWork,
  [RoleKey.TEST]: summarizeTest,
  [RoleKey.REVIEW]: summarizeReview,
  [RoleKey.DISPATCH]: summarizeDispatch,
  [RoleKey.WATCH]: summarizeWatch,
  [RoleKey.CLEANUP]: summarizeCleanup,
  [RoleKey.EVAL]: summarizeClaude,
  [RoleKey.WORKSPACE]: summarizeClaude,
};

export function summarizeLog(role: string, lines: readonly string[]): LogSummary {
  const summarize: Summarizer = SUMMARIZERS[role as RoleKey] ?? summarizeClaude;
  const summary: LogDraft = summarize(lines);
  return { ...summary, fromLog: summary.handoff !== "" && summary.handoff === lastLine(lines) };
}

export function issueNumbersOf(lines: readonly string[]): number[] {
  const numbers: number[] = lines.flatMap((line: string): number[] => {
    const found: string | undefined = /건너뜀|그대로 둬요/.test(line) ? undefined : /(?:^issue|이슈) #(\d+)/.exec(line)?.[1];
    return found === undefined ? [] : [Number(found)];
  });
  return [...new Set(numbers)].sort((left: number, right: number): number => left - right);
}

const BUSY_ROLES: readonly string[] = [RoleKey.DISPATCH, RoleKey.WATCH, RoleKey.CLEANUP];

export function summaryTargets<T extends { readonly role: string }>(files: readonly T[], max: number, busyMax: number): T[] {
  return [
    ...files.filter((file: T): boolean => !BUSY_ROLES.includes(file.role)).slice(0, max),
    ...files.filter((file: T): boolean => BUSY_ROLES.includes(file.role)).slice(0, busyMax),
  ];
}
