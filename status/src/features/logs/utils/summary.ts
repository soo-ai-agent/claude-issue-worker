import { RoleKey } from "@/config/engine";
import { StatusTone } from "@/types/status-tone";

/** 로그에서 읽은 사실 하나입니다. 예: { label: "커밋", value: "2개", tone: OK } */
export interface LogFact {
  readonly label: string;
  readonly value: string;
  readonly tone: StatusTone;
}

export interface LogSummary {
  readonly facts: LogFact[];
  // 다음에 누구에게 넘겼는지 한 줄. 목록 화면의 「결과」 칸에도 써요
  readonly handoff: string;
  // handoff 가 로그 마지막 줄 그대로면 참. GitHub 에서 읽은 데이터라 데이터 색으로 그려요
  readonly fromLog: boolean;
}

// ponytail: 엔진이 찍는 문구를 정규식으로 읽어요. 문구가 바뀌면 사실이 빠질 뿐 깨지지 않아요
function lastMatch(lines: readonly string[], pattern: RegExp): RegExpExecArray | null {
  for (let index = lines.length - 1; index >= 0; index -= 1) {
    const match: RegExpExecArray | null = pattern.exec(lines[index]);
    if (match !== null) {
      return match;
    }
  }
  return null;
}

function countOf(lines: readonly string[], pattern: RegExp): number {
  return lines.filter((line: string) => pattern.test(line)).length;
}

function lastLine(lines: readonly string[]): string {
  return lines.findLast((line: string) => line.trim() !== "")?.trim() ?? "";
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

function summarizeWork(lines: readonly string[]): Omit<LogSummary, "fromLog"> {
  // 커밋을 올렸다는 줄과 Claude 가 부른 git commit 을 함께 봐요. 끝에 한꺼번에 올린 커밋은 앞의 줄을 남기지 않아요
  // ponytail: 실패한 git commit 도 세요. 정확한 수가 필요하면 엔진이 push 때 커밋 목록을 찍게 바꿔요
  const announced: string[] = lines.flatMap((line: string) => /^커밋을 올렸어요: (.+)$/.exec(line)?.[1] ?? []);
  const called: string[] = lines.flatMap((line: string) => /^→ Bash .*git commit .*-m "([^"]+)/.exec(line)?.[1] ?? []);
  const commits: string[] = called.length > announced.length ? called : announced;
  const pr: string | undefined = lastMatch(lines, /^PR #(\d+) 생성됨/)?.[1];
  const pushed: boolean = lines.some((line: string) => /^To https?:\/\//.test(line));
  const planned: boolean = lines.some((line: string) => line.startsWith("── 계획을 세워요"));
  const planFailed: boolean = lines.some((line: string) => line.startsWith("⚠ 계획을 세우지 못했어요"));
  const facts: LogFact[] = [
    fact("계획", planFailed ? "못 세움" : planned ? "세움" : "없음", planFailed ? StatusTone.FAILED : planned ? StatusTone.OK : StatusTone.IDLE),
    fact("커밋", commits.length === 0 ? "없음" : `${commits.length}개 · ${commits[commits.length - 1]}`, commits.length === 0 ? StatusTone.IDLE : StatusTone.OK),
    fact("PR", pr !== undefined ? `#${pr} 생성` : pushed ? "기존 PR 갱신" : "없음", pr !== undefined || pushed ? StatusTone.OK : StatusTone.IDLE),
    fact("push", pushed ? "올림" : "안 함", pushed ? StatusTone.OK : StatusTone.IDLE),
    toolErrorFact(lines),
  ];
  let handoff: string = lastLine(lines);
  if (lines.some((line: string) => line.startsWith("테스터를 띄웠어요"))) {
    handoff = "테스터에게 넘겼어요";
  } else if (lines.some((line: string) => /^변경 없음|변경 없음 \(/.test(line))) {
    handoff = "변경이 없어 넘기지 않았어요";
  } else if (pr !== undefined || pushed) {
    // 테스터가 없으면 엔진이 말없이 리뷰어를 띄워요
    handoff = "리뷰어에게 넘겼어요";
  }
  return { facts: facts, handoff: handoff };
}

function summarizeTest(lines: readonly string[]): Omit<LogSummary, "fromLog"> {
  const pass: string | undefined = lastMatch(lines, /^ℹ pass (\d+)/)?.[1];
  const fail: string | undefined = lastMatch(lines, /^ℹ fail (\d+)/)?.[1];
  const exitCode: string | undefined = lastMatch(lines, /^테스트 명령 종료 코드: (\d+)/)?.[1];
  // 보고서의 "- 커밋: `abc123 제목`" 이 먼저, 없으면 push 한 해시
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
  if (lines.some((line: string) => line.includes("리뷰어를 띄웠어요"))) {
    handoff = "리뷰어에게 넘겼어요";
  } else if (lines.some((line: string) => line.startsWith("재작업 트리거됨"))) {
    handoff = "일꾼에게 다시 맡겼어요";
  } else if (lines.some((line: string) => line.startsWith("diff 없음"))) {
    handoff = "diff 가 없어 넘기지 않았어요";
  } else if (lines.some((line: string) => /^⚠️|재작업을 띄우지 않아요/.test(line))) {
    handoff = "멈췄어요 — 사람이 봐야 해요";
  }
  return { facts: facts, handoff: handoff };
}

/** "## 지적" 아래 "- " 항목 수입니다. 첫 내용이 "없음" 이면 0 이에요. 머리가 없으면 null. */
export function countFindings(lines: readonly string[]): number | null {
  const start: number = lines.findLastIndex((line: string) => line.trim() === "## 지적");
  if (start === -1) {
    return null;
  }
  const end: number = lines.findIndex((line: string, index: number) => index > start && line.startsWith("## "));
  const body: string[] = lines.slice(start + 1, end === -1 ? undefined : end).filter((line: string) => line.trim() !== "");
  if (body[0]?.trim() === "없음") {
    return 0;
  }
  return body.filter((line: string) => line.startsWith("- ")).length;
}

function summarizeReview(lines: readonly string[]): Omit<LogSummary, "fromLog"> {
  const verdict: LogFact | null = verdictFact(lines, "APPROVED");
  const findings: number | null = countFindings(lines);
  const facts: LogFact[] = [
    verdict,
    findings === null ? null : fact("지적", `${findings}개`, findings === 0 ? StatusTone.OK : StatusTone.WAITING),
  ].filter((found: LogFact | null): found is LogFact => found !== null);
  let handoff: string = lastLine(lines);
  if (lines.some((line: string) => line.startsWith("재작업 트리거됨"))) {
    handoff = "일꾼에게 다시 맡겼어요";
  } else if (lines.some((line: string) => line.includes("사람에게 넘김") || line.startsWith("⚠️"))) {
    handoff = "멈췄어요 — 사람이 봐야 해요";
  } else if (verdict?.value === "APPROVED") {
    // 승인하면 라벨만 바꾸고, 지켜보기가 CI 와 병합 관문을 이어받아요
    handoff = "지켜보기에게 넘겼어요(CI 확인)";
  } else if (lines.some((line: string) => line.startsWith("테스터가 먼저 돌아요"))) {
    handoff = "테스터가 먼저 돌아요";
  } else if (lines.some((line: string) => line.startsWith("diff 없음"))) {
    handoff = "diff 가 없어 넘기지 않았어요";
  }
  return { facts: facts, handoff: handoff };
}

function summarizeDispatch(lines: readonly string[]): Omit<LogSummary, "fromLog"> {
  // "검사 1건, 착수 1건, 질문 0건" 끝줄이 있으면 그 숫자를, 없으면 항목 줄을 세요
  const total: RegExpExecArray | null = lastMatch(lines, /^검사 (\d+)건, 착수 (\d+)건, 질문 (\d+)건/);
  const started: string[] = lines.flatMap((line: string) => /^issue #(\d+):? 착수/.exec(line)?.[1] ?? []);
  // 「건너뜀 — 완료 기준이 없어 질문했어요」는 질문으로만 세요
  const skipped: number = countOf(lines, /건너뜀(?! — 완료 기준이 없어 질문)/);
  const startedCount: number = total === null ? started.length : Number(total[2]);
  const facts: LogFact[] = [
    ...(total === null ? [] : [fact("검사", `${total[1]}건`, StatusTone.IDLE)]),
    fact("착수", `${startedCount}건`, startedCount > 0 ? StatusTone.OK : StatusTone.IDLE),
    fact("건너뜀", `${skipped}건`, StatusTone.IDLE),
    fact("질문", `${total === null ? countOf(lines, /질문했어요/) : total[3]}건`, StatusTone.IDLE),
  ];
  const handoff: string = started.length > 0
    ? `${started.map((number: string) => `이슈 #${number}`).join(", ")} 을 일꾼에게 넘겼어요`
    : startedCount === 0 && (total !== null || skipped > 0) ? "착수한 이슈가 없어요" : lastLine(lines);
  return { facts: facts, handoff: handoff };
}

function summarizeWatch(lines: readonly string[]): Omit<LogSummary, "fromLog"> {
  const ci: string[] = lines.flatMap((line: string) => {
    const match: RegExpExecArray | null = /^PR #(\d+):? CI (\w+)/.exec(line);
    return match === null ? [] : [`#${match[1]} ${match[2]}`];
  });
  const passedGates: number = countOf(lines, /관문 ✓/);
  const failedGates: number = countOf(lines, /관문 ✗/);
  const facts: LogFact[] = [
    ...(ci.length === 0 ? [] : [fact("CI", ci.join(", "), ci.some((text: string) => text.endsWith("failure")) ? StatusTone.FAILED : ci.every((text: string) => text.endsWith("success")) ? StatusTone.OK : StatusTone.WAITING)]),
    ...(passedGates + failedGates === 0 ? [] : [fact("관문", `✓ ${passedGates} · ✗ ${failedGates}`, failedGates === 0 ? StatusTone.OK : StatusTone.WAITING)]),
  ];
  const action: string | undefined = lastMatch(lines, /(병합했어요|claude-passed 를 붙여요|고치기 요청|멈춤|다시 돌렸어요|기다려요|다음에 봐요)/)?.input;
  if (action !== undefined) {
    facts.push(fact("마지막 조치", action.replace(/^⚠?\s*(PR )?#\d+: /, ""), /멈춤|못했어요/.test(action) ? StatusTone.FAILED : StatusTone.OK));
  }
  let handoff: string = lastLine(lines);
  if (action === undefined) {
    if (ci.length > 0) {
      handoff = "CI 결과를 확인했어요";
    }
  } else if (action.includes("병합했어요")) {
    handoff = "병합했어요";
  } else if (action.includes("고치기 요청")) {
    handoff = "일꾼에게 CI 고치기를 맡겼어요";
  } else if (action.includes("claude-passed") || action.includes("멈춤")) {
    handoff = "사람에게 넘겼어요(병합 결정)";
  }
  return { facts: facts, handoff: handoff };
}

function summarizeCleanup(lines: readonly string[]): Omit<LogSummary, "fromLog"> {
  const closed: number = countOf(lines, /닫았어요|지웠어요/);
  const kept: number = countOf(lines, /그대로 둬요|건너뜀/);
  const facts: LogFact[] = lines.length === 0
    ? []
    : [fact("닫음", `${closed}개`, closed > 0 ? StatusTone.OK : StatusTone.IDLE), fact("그대로 둠", `${kept}개`, StatusTone.IDLE)];
  return { facts: facts, handoff: closed > 0 ? `${closed}개를 정리했어요` : lines.length === 0 ? "정리할 것이 없었어요" : lastLine(lines) };
}

function summarizeClaude(lines: readonly string[]): Omit<LogSummary, "fromLog"> {
  return {
    facts: [
      fact("Claude 호출", `${countOf(lines, /^✅ 완료/)}번`, StatusTone.IDLE),
      fact("도구 호출", `${countOf(lines, /^→ /)}번`, StatusTone.IDLE),
      toolErrorFact(lines),
    ],
    handoff: lastLine(lines),
  };
}

type Summarizer = (lines: readonly string[]) => Omit<LogSummary, "fromLog">;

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

/**
 * 역할마다 로그에서 한 일과 넘겨준 곳을 뽑아요. 모르는 형식이면 사실이 줄 뿐 던지지 않아요.
 *
 * @param role - 머리말의 역할. 모르는 역할은 Claude 호출 수만 세요.
 * @param lines - 머리말을 뗀 줄.
 */
export function summarizeLog(role: string, lines: readonly string[]): LogSummary {
  const summarize: Summarizer = SUMMARIZERS[role as RoleKey] ?? summarizeClaude;
  const summary = summarize(lines);
  // ponytail: 요약기마다 출처를 들고 다니지 않고, 마지막 줄과 같은지로 가려요
  return { ...summary, fromLog: summary.handoff !== "" && summary.handoff === lastLine(lines) };
}

// 몇 분마다 도는 착수·정리 행이 앞을 채워도 일꾼·테스터·리뷰어·지켜보기 행을 먼저 읽어요
const BUSY_ROLES: readonly string[] = [RoleKey.DISPATCH, RoleKey.CLEANUP];

/** 목록에서 요약할 로그 max 개를 골라요. 자주 도는 착수·정리는 뒤로 미뤄요(같은 묶음 안 순서는 그대로). */
export function summaryTargets<T extends { readonly role: string }>(files: readonly T[], max: number): T[] {
  return [
    ...files.filter((file: T) => !BUSY_ROLES.includes(file.role)),
    ...files.filter((file: T) => BUSY_ROLES.includes(file.role)),
  ].slice(0, max);
}
