import { Criterion, type CriterionScores } from "@/features/eval/types/eval";
import type { NewIssue } from "@/types/dashboard";

export const CRITERION_LABELS: Record<Criterion, string> = {
  [Criterion.DETECT]: "결함 탐지",
  [Criterion.FALSE_POSITIVE]: "오탐 없음",
  [Criterion.EVIDENCE]: "근거 정확성",
};

// GitHub 이슈 본문은 65536자까지 받는다
const ISSUE_BODY_MAX_LENGTH: number = 60000;

export function percentText(score: number | null | undefined): string {
  return score === null || score === undefined ? "-" : `${Math.round(score * 100)}%`;
}

/** 앞 결과보다 몇 %p 바뀌었는지입니다. 앞 결과가 없으면 빈 글입니다. */
export function changeText(now: number | null | undefined, before: number | null | undefined): string {
  if (now === null || now === undefined || before === null || before === undefined) {
    return "";
  }
  const points: number = Math.round((now - before) * 100);
  if (points === 0) {
    return "±0";
  }
  return points > 0 ? `+${points}%p` : `${points}%p`;
}

export function scoreOf(scores: CriterionScores, criterion: Criterion): number | null {
  return scores[criterion] ?? null;
}

/**
 * 실패 로그로 스킬을 고치게 하는 이슈입니다. 이슈 자동화가 PR 을 열면 claude-eval 이 같은 조건으로 전후를 견줍니다.
 *
 * @param skill - 고칠 스킬 이름.
 * @param failureLog - 기록 브랜치의 failures.md.
 */
export function fixIssueOf(skill: string, failureLog: string): NewIssue {
  const body: string = [
    `\`.claude/evals/${skill}\` 의 Eval 에서 떨어진 사례를 아래 실패 로그로 보고 \`.claude/skills/${skill}/SKILL.md\` 를 고쳐 주세요.`,
    "",
    "- `.claude/evals/` 의 사례와 채점 기준은 고치지 않아요. 시험을 바꾸면 전후를 견줄 수 없어요.",
    "- 실패한 사례에만 맞는 문장(사례의 파일 이름, 함수 이름)을 넣지 않아요. 같은 종류의 다른 코드에도 통하는 규칙으로 고쳐요.",
    "- 지금 통과하는 사례가 떨어지지 않게, 고친 규칙이 다른 규칙과 부딪히지 않는지 확인해요.",
    "- PR 이 열리면 claude-eval 이 같은 모델, 채점 모델, 반복 횟수로 다시 돌려 전후를 견줘요.",
    "",
    failureLog,
  ].join("\n");
  return { title: `${skill} 스킬을 Eval 실패 로그로 고치기`, body: body.slice(0, ISSUE_BODY_MAX_LENGTH) };
}
