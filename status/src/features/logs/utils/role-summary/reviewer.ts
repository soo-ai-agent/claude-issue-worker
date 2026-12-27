// 리뷰어(바뀐 코드를 읽고 고칠 점을 찾는 역할)의 로그에서 요약을 뽑는다
import {
  REASON_PATTERN,
  type RoleSummary,
  VERDICT_PATTERN,
  findLastValue,
  getLastLine,
} from "@/features/logs/utils/role-summary/shared";
import type { LogFact } from "@/features/logs/types";
import { StatusTone } from "@/types/shared";

export function makeReviewerSummary(lines: string[]): RoleSummary {
  const facts: LogFact[] = [];

  const verdict = findLastValue(lines, VERDICT_PATTERN);
  if (verdict !== null) {
    const tone = verdict === "APPROVED" ? StatusTone.OK : StatusTone.FAILED;
    facts.push({ label: "판정", value: verdict, tone });
  }

  const findingCount = countFindings(lines);
  if (findingCount !== null) {
    const tone = findingCount === 0 ? StatusTone.OK : StatusTone.WAITING;
    facts.push({ label: "지적", value: `${findingCount}개`, tone });
  }

  return { facts, handoff: getReviewerHandoff(lines, verdict) };
}

function getReviewerHandoff(lines: string[], verdict: string | null): string {
  if (lines.some((line) => line.startsWith("재작업 트리거됨"))) {
    return "일꾼에게 다시 맡겼어요";
  }
  if (lines.some((line) => line.startsWith("⚠️") || line.includes("사람에게 넘김"))) {
    return "멈췄어요 — 사람이 봐야 해요";
  }
  if (verdict === "APPROVED") {
    return "지켜보기에게 넘겼어요(CI 확인)";
  }
  if (lines.some((line) => line.startsWith("테스터가 먼저 돌아요"))) {
    return "테스터가 먼저 돌아요";
  }
  if (lines.some((line) => line.startsWith("diff 없음"))) {
    return "diff 가 없어 넘기지 않았어요";
  }
  return getLastLine(lines);
}

// 보고서의 「## 지적」 아래에서 「- 」로 시작하는 줄을 센다. 그 제목이 없으면 null
export function countFindings(lines: string[]): number | null {
  const titleIndex = lines.findLastIndex((line) => line.trim() === "## 지적");
  if (titleIndex === -1) {
    return null;
  }
  const linesBelow = lines.slice(titleIndex + 1).filter((line) => line.trim() !== "");
  if (linesBelow.length > 0 && linesBelow[0].trim() === "없음") {
    return 0;
  }
  let count = 0;
  for (const line of linesBelow) {
    if (line.startsWith("## ")) {
      break;
    }
    if (line.startsWith("- ")) {
      count += 1;
    }
  }
  return count;
}

export function makeReviewerDoneText(lines: string[]): string {
  const verdict = findLastValue(lines, VERDICT_PATTERN);
  if (verdict === null) {
    return "";
  }
  const reason = findLastValue(lines, REASON_PATTERN) ?? "";
  if (verdict === "APPROVED") {
    return `바뀐 코드를 읽고 고칠 점 없이 통과시켰어요. ${reason}`.trim();
  }
  if (verdict !== "CHANGES_REQUESTED") {
    return `바뀐 코드를 읽었지만 통과인지 판단하지 못했어요. ${reason}`.trim();
  }
  const findingCount = countFindings(lines);
  if (findingCount === null || findingCount === 0) {
    return `바뀐 코드를 읽고 고칠 점을 찾았어요. ${reason}`.trim();
  }
  return `바뀐 코드를 읽고 고칠 점 ${findingCount}개를 찾았어요. ${reason}`.trim();
}
