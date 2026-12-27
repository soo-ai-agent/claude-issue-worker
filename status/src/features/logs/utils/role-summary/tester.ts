// 테스터(완료 기준을 테스트로 옮겨 돌리는 역할)의 로그에서 요약을 뽑는다
import {
  REASON_PATTERN,
  type RoleSummary,
  VERDICT_PATTERN,
  findLastValue,
  getLastLine,
} from "@/features/logs/utils/role-summary/shared";
import type { LogFact } from "@/features/logs/types";
import { StatusTone } from "@/types/shared";

// node --test 가 끝에 찍는 수. 예: 「ℹ pass 11」, 「ℹ fail 0」
const PASS_COUNT_PATTERN = /^ℹ pass (\d+)/;
const FAIL_COUNT_PATTERN = /^ℹ fail (\d+)/;
// 예: 「테스트 명령 종료 코드: 0」. 테스트 출력이 줄을 바꾸지 않고 끝나면 그 뒤에 붙어 줄 머리에 오지 않는다
const EXIT_CODE_PATTERN = /테스트 명령 종료 코드: (\d+)$/;
// 테스터가 보고서에 적은 커밋. 예: 「- 커밋: `6dd616d test: getItemCount 완료 기준 테스트 추가`」
const REPORT_COMMIT_PATTERN = /^- 커밋: `?([^`]+)`?/;
// git push 의 출력. 뒤 커밋을 읽는다. 예: 「   d35ca74..6dd616d  claude/issue-7 -> claude/issue-7」
const PUSHED_HASH_PATTERN = /^\s+[0-9a-f]{7,}\.\.([0-9a-f]{7,})\s/;

export function makeTesterSummary(lines: string[]): RoleSummary {
  const facts: LogFact[] = [];

  const verdict = findFinalVerdict(lines);
  if (verdict !== null) {
    const tone = verdict === "PASSED" ? StatusTone.OK : StatusTone.FAILED;
    facts.push({ label: "판정", value: verdict, tone });
  }

  const passCount = findLastValue(lines, PASS_COUNT_PATTERN);
  const failCount = findLastValue(lines, FAIL_COUNT_PATTERN);
  if (passCount !== null || failCount !== null) {
    const hasFailure = failCount !== null && failCount !== "0";
    facts.push({
      label: "테스트",
      value: `통과 ${passCount ?? "?"} · 실패 ${failCount ?? "?"}`,
      tone: hasFailure ? StatusTone.FAILED : StatusTone.OK,
    });
  }

  const exitCode = findLastValue(lines, EXIT_CODE_PATTERN);
  if (exitCode !== null) {
    const tone = exitCode === "0" ? StatusTone.OK : StatusTone.FAILED;
    facts.push({ label: "종료 코드", value: exitCode, tone });
  }

  const commit =
    findLastValue(lines, REPORT_COMMIT_PATTERN) ?? findLastValue(lines, PUSHED_HASH_PATTERN);
  if (commit === null) {
    facts.push({ label: "테스트 커밋", value: "없음", tone: StatusTone.IDLE });
  } else {
    facts.push({ label: "테스트 커밋", value: commit, tone: StatusTone.OK });
  }

  return { facts, handoff: getTesterHandoff(lines) };
}

function getTesterHandoff(lines: string[]): string {
  if (lines.some((line) => line.includes("리뷰어를 띄웠어요"))) {
    return "리뷰어에게 넘겼어요";
  }
  if (lines.some((line) => line.startsWith("재작업 트리거됨"))) {
    return "일꾼에게 다시 맡겼어요";
  }
  if (lines.some((line) => line.startsWith("diff 없음"))) {
    return "diff 가 없어 넘기지 않았어요";
  }
  if (lines.some((line) => line.startsWith("⚠️") || line.includes("재작업을 띄우지 않아요"))) {
    return "멈췄어요 — 사람이 봐야 해요";
  }
  return getLastLine(lines);
}

export function makeTesterDoneText(lines: string[]): string {
  const verdict = findFinalVerdict(lines);
  if (verdict === null) {
    return "";
  }
  const reason = findLastValue(lines, REASON_PATTERN);
  const isOnlyRun = isTestOnlyRun(lines);

  if (verdict === "PASSED") {
    const passedText = isOnlyRun
      ? "테스트를 돌려 통과시켰어요."
      : "테스트를 쓰고 돌려 통과시켰어요.";
    return `${passedText} ${reason ?? getPassCountText(lines)}`.trim();
  }
  if (verdict === "FAILED") {
    const failedText = isOnlyRun
      ? "테스트를 돌렸는데 통과하지 못했어요."
      : "테스트를 쓰고 돌렸는데 통과하지 못했어요.";
    return `${failedText} ${reason ?? ""}`.trim();
  }
  return `테스트를 끝까지 돌리지 못했어요. ${reason ?? ""}`.trim();
}

// 사람이 push 한 PR 이면 테스트를 새로 쓰지 않고 돌리기만 한다
function isTestOnlyRun(lines: string[]): boolean {
  return lines.some((line) => line.includes("테스트 쓰기 — 사람이 push 한"));
}

// 엔진의 test/lib.sh 와 같은 차례로 정한다. 테스터가 통과라고 적었어도 테스트 명령이 실패했으면 실패다
function findFinalVerdict(lines: string[]): string | null {
  const exitCode = findLastValue(lines, EXIT_CODE_PATTERN);
  // 테스트 명령을 돌리기 전에 멈춘 실행에는 판정이 없다
  if (exitCode === null) {
    return null;
  }
  if (exitCode !== "0") {
    return "FAILED";
  }
  // 돌리기만 한 실행의 로그에는 판정 줄이 없다
  if (isTestOnlyRun(lines)) {
    return "PASSED";
  }
  return findLastValue(lines, VERDICT_PATTERN);
}

function getPassCountText(lines: string[]): string {
  const passCount = findLastValue(lines, PASS_COUNT_PATTERN);
  return passCount === null ? "" : `테스트 ${passCount}개가 통과했어요.`;
}
