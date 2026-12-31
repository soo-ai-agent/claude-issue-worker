import { REASON_PATTERN, type RoleSummary, VERDICT_PATTERN, findLastValue, getLastLine } from "@/features/logs/utils/role-summary/shared";
import type { LogFact } from "@/features/logs/types/log-fact";
import { StatusTone } from "@/types/status-tone";
import { readReviewFindings } from "@/utils/review-findings";

export function makeReviewerSummary(lines: readonly string[]): RoleSummary {
  const facts: LogFact[] = [];

  const verdict: string | null = findLastValue(lines, VERDICT_PATTERN);
  if (verdict !== null) {
    const tone: StatusTone = verdict === "APPROVED" ? StatusTone.OK : StatusTone.FAILED;
    facts.push({ label: "판정", value: verdict, tone });
  }

  const findings: string[] | null = readReviewFindings(lines);
  if (findings !== null) {
    const tone: StatusTone = findings.length === 0 ? StatusTone.OK : StatusTone.WAITING;
    facts.push({ label: "지적", value: `${findings.length}개`, tone });
  }

  return { facts, handoff: getReviewerHandoff(lines, verdict) };
}

function getReviewerHandoff(lines: readonly string[], verdict: string | null): string {
  if (lines.some((line: string): boolean => line.startsWith("재작업 트리거됨"))) {
    return "일꾼에게 다시 맡겼어요";
  }
  if (lines.some((line: string): boolean => line.startsWith("⚠️") || line.includes("사람에게 넘김"))) {
    return "멈췄어요 — 사람이 봐야 해요";
  }
  if (verdict === "APPROVED") {
    return "지켜보기에게 넘겼어요(자동 검사)";
  }
  if (lines.some((line: string): boolean => line.startsWith("테스터가 먼저 돌아요"))) {
    return "테스터가 먼저 돌아요";
  }
  if (lines.some((line: string): boolean => line.startsWith("diff 없음"))) {
    return "diff 가 없어 넘기지 않았어요";
  }
  return getLastLine(lines);
}

export function makeReviewerDoneText(lines: readonly string[]): string {
  const verdict: string | null = findLastValue(lines, VERDICT_PATTERN);
  if (verdict === null) {
    return "";
  }
  const reason: string = findLastValue(lines, REASON_PATTERN) ?? "";
  if (verdict === "APPROVED") {
    return `바뀐 코드를 읽고 고칠 점 없이 통과시켰어요. ${reason}`.trim();
  }
  if (verdict !== "CHANGES_REQUESTED") {
    return `바뀐 코드를 읽었지만 통과인지 판단하지 못했어요. ${reason}`.trim();
  }
  const findings: string[] | null = readReviewFindings(lines);
  if (findings === null || findings.length === 0) {
    return `바뀐 코드를 읽고 고칠 점을 찾았어요. ${reason}`.trim();
  }
  return `바뀐 코드를 읽고 고칠 점 ${findings.length}개를 찾았어요. ${reason}`.trim();
}
