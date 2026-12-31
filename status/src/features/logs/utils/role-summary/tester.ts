import { REASON_PATTERN, type RoleSummary, VERDICT_PATTERN, findLastValue, getLastLine } from "@/features/logs/utils/role-summary/shared";
import { COMMIT_RANGE_PATTERN } from "@/features/logs/utils/sections";
import type { LogFact } from "@/features/logs/types/log-fact";
import { StatusTone } from "@/types/status-tone";

// 예: 「ℹ pass 11」
const PASS_COUNT_PATTERN: RegExp = /^ℹ pass (\d+)/;
const FAIL_COUNT_PATTERN: RegExp = /^ℹ fail (\d+)/;
// 테스트 출력이 줄을 바꾸지 않고 끝나면 그 뒤에 붙어 줄 머리에 오지 않는다. 예: 「테스트 명령 종료 코드: 0」
const EXIT_CODE_PATTERN: RegExp = /테스트 명령 종료 코드: (\d+)$/;
// 예: 「- 커밋: `6dd616d test: getItemCount 완료 기준 테스트 추가`」
const REPORT_COMMIT_PATTERN: RegExp = /^- 커밋: `?([^`]+)`?/;

export function makeTesterSummary(lines: readonly string[]): RoleSummary {
  const facts: LogFact[] = [];

  const verdict: string | null = findFinalVerdict(lines);
  if (verdict !== null) {
    const tone: StatusTone = verdict === "PASSED" ? StatusTone.OK : StatusTone.FAILED;
    facts.push({ label: "판정", value: verdict, tone });
  }

  const passCount: string | null = findLastValue(lines, PASS_COUNT_PATTERN);
  const failCount: string | null = findLastValue(lines, FAIL_COUNT_PATTERN);
  if (passCount !== null || failCount !== null) {
    const hasFailure: boolean = failCount !== null && failCount !== "0";
    facts.push({
      label: "테스트",
      value: `통과 ${passCount ?? "?"} · 실패 ${failCount ?? "?"}`,
      tone: hasFailure ? StatusTone.FAILED : StatusTone.OK,
    });
  }

  const exitCode: string | null = findLastValue(lines, EXIT_CODE_PATTERN);
  if (exitCode !== null) {
    const tone: StatusTone = exitCode === "0" ? StatusTone.OK : StatusTone.FAILED;
    facts.push({ label: "종료 코드", value: exitCode, tone });
  }

  const commit: string | null = findLastValue(lines, REPORT_COMMIT_PATTERN) ?? findLastValue(lines, COMMIT_RANGE_PATTERN);
  if (commit === null) {
    facts.push({ label: "테스트 커밋", value: "없음", tone: StatusTone.IDLE });
  } else {
    facts.push({ label: "테스트 커밋", value: commit, tone: StatusTone.OK });
  }

  return { facts, handoff: getTesterHandoff(lines) };
}

function getTesterHandoff(lines: readonly string[]): string {
  if (lines.some((line: string): boolean => line.includes("리뷰어를 띄웠어요"))) {
    return "리뷰어에게 넘겼어요";
  }
  if (lines.some((line: string): boolean => line.startsWith("재작업 트리거됨"))) {
    return "일꾼에게 다시 맡겼어요";
  }
  if (lines.some((line: string): boolean => line.startsWith("diff 없음"))) {
    return "diff 가 없어 넘기지 않았어요";
  }
  if (lines.some((line: string): boolean => line.startsWith("⚠️") || line.includes("재작업을 띄우지 않아요"))) {
    return "멈췄어요 — 사람이 봐야 해요";
  }
  return getLastLine(lines);
}

export function makeTesterDoneText(lines: readonly string[]): string {
  const verdict: string | null = findFinalVerdict(lines);
  if (verdict === null) {
    return "";
  }
  const reason: string | null = findLastValue(lines, REASON_PATTERN);
  const isOnlyRun: boolean = isTestOnlyRun(lines);

  if (verdict === "PASSED") {
    const passedText: "테스트를 돌려 통과시켰어요." | "테스트를 쓰고 돌려 통과시켰어요." = isOnlyRun ? "테스트를 돌려 통과시켰어요." : "테스트를 쓰고 돌려 통과시켰어요.";
    return `${passedText} ${reason ?? getPassCountText(lines)}`.trim();
  }
  if (verdict === "FAILED") {
    const failedText: string = isOnlyRun ? "테스트를 돌렸는데 통과하지 못했어요." : "테스트를 쓰고 돌렸는데 통과하지 못했어요.";
    return `${failedText} ${reason ?? ""}`.trim();
  }
  return `테스트를 끝까지 돌리지 못했어요. ${reason ?? ""}`.trim();
}

function isTestOnlyRun(lines: readonly string[]): boolean {
  return lines.some((line: string): boolean => line.includes("테스트 쓰기 — 사람이 push 한"));
}

// 엔진의 test/lib.sh 와 같은 차례로 정해야 한다
function findFinalVerdict(lines: readonly string[]): string | null {
  const exitCode: string | null = findLastValue(lines, EXIT_CODE_PATTERN);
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

function getPassCountText(lines: readonly string[]): string {
  const passCount: string | null = findLastValue(lines, PASS_COUNT_PATTERN);
  return passCount === null ? "" : `테스트 ${passCount}개가 통과했어요.`;
}
