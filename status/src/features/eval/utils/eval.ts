import { Criterion } from "@/features/eval/types/criterion";
import { MetricUnit } from "@/features/eval/types/metric-unit";
import type { NewIssue } from "@/types/new-issue";

export const CRITERION_LABELS: Record<Criterion, string> = {
  [Criterion.DETECT]: "결함 탐지",
  [Criterion.FALSE_POSITIVE]: "오탐 없음",
  [Criterion.EVIDENCE]: "근거 정확성",
};

export function getCriterionLabel(criterion: string): string {
  return CRITERION_LABELS[criterion as Criterion] ?? criterion;
}

export function isRatio(unit: MetricUnit): boolean {
  return unit === MetricUnit.PERCENT || unit === MetricUnit.SCORE;
}

export function makeValueText(value: number | null, unit: MetricUnit): string {
  return value === null ? "-" : makeAmount(value, unit).text;
}

const DELTA_SUFFIX: Record<MetricUnit, string> = {
  [MetricUnit.PERCENT]: "p",
  [MetricUnit.SCORE]: "점",
  [MetricUnit.SECONDS]: "",
  [MetricUnit.USD]: "",
};

export function getDeltaSign(candidate: number | null, baseline: number | null, unit: MetricUnit): number {
  if (candidate === null || baseline === null) {
    return 0;
  }
  const { amount }: Amount = makeAmount(Math.abs(candidate - baseline), unit);
  return amount === 0 ? 0 : Math.sign(candidate - baseline);
}

export function makeDeltaText(candidate: number | null, baseline: number | null, unit: MetricUnit): string {
  if (candidate === null || baseline === null) {
    return "";
  }
  const sign: number = getDeltaSign(candidate, baseline, unit);
  if (sign === 0) {
    return "±0";
  }
  const { text }: Amount = makeAmount(Math.abs(candidate - baseline), unit);
  const arrow: "▲" | "▼" = sign > 0 ? "▲" : "▼";
  return `${arrow}${text}${DELTA_SUFFIX[unit]}`;
}

interface Amount {
  amount: number;
  text: string;
}

function makeAmount(value: number, unit: MetricUnit): Amount {
  switch (unit) {
    case MetricUnit.PERCENT: {
      const amount: number = Math.round(value * 1000) / 10;
      return { amount, text: `${amount}%` };
    }
    case MetricUnit.SCORE: {
      const amount: number = Math.round(value * 100);
      return { amount, text: `${amount}` };
    }
    case MetricUnit.SECONDS: {
      const amount: number = Math.round(value);
      return { amount, text: `${amount}초` };
    }
    case MetricUnit.USD: {
      const amount: number = Math.round(value * 100) / 100;
      return { amount, text: `$${amount.toFixed(2)}` };
    }
  }
}

export function makePercentText(score: number | null): string {
  return score === null ? "-" : `${Math.round(score * 100)}%`;
}

export function makeChangeText(now: number | null, before: number | null | undefined): string {
  if (now === null || before === null || before === undefined) {
    return "";
  }
  const points: number = Math.round((now - before) * 100);
  if (points === 0) {
    return "±0";
  }
  return points > 0 ? `+${points}%p` : `${points}%p`;
}

// GitHub 이슈 본문은 65536자까지 받는다
const ISSUE_BODY_MAX_LENGTH: number = 60000;

export function makeFixIssue(skill: string, failureLog: string): NewIssue {
  const body: string = [
    `\`.claude/evals/${skill}\` 의 Eval 에서 떨어진 사례를 아래 실패 로그로 보고 \`.claude/skills/${skill}/SKILL.md\` 를 고쳐 주세요.`,
    "이 저장소에 그 파일이 없으면 Eval 은 공유 스킬 저장소의 스킬로 채점했어요. 그때는 공유 스킬 저장소의 같은 경로를 고치고, 이 저장소에 복사본을 만들지 않아요.",
    "",
    "- `.claude/evals/` 의 사례와 채점 기준은 고치지 않아요. 시험을 바꾸면 전후를 견줄 수 없어요.",
    "- 실패한 사례에만 맞는 문장(사례의 파일 이름, 함수 이름)을 넣지 않아요. 같은 종류의 다른 코드에도 통하는 규칙으로 고쳐요.",
    "- 지금 통과하는 사례가 떨어지지 않게, 고친 규칙이 다른 규칙과 부딪히지 않는지 확인해요.",
    "- PR 이 열리면 claude-eval 이 같은 모델, 채점 모델, 반복 횟수로 다시 돌려 전후를 견줘요.",
    "",
    "## 완료 기준",
    "",
    `- [ ] \`.claude/skills/${skill}/SKILL.md\` 만 고친다(이 저장소에 없으면 공유 스킬 저장소의 같은 파일)`,
    "- [ ] 실패 로그의 사례가 통과하도록 원인이 된 규칙을 고친다",
    "",
    failureLog,
  ].join("\n");
  return {
    title: `${skill} 스킬을 Eval 실패 로그로 고치기`,
    body: body.slice(0, ISSUE_BODY_MAX_LENGTH),
  };
}
