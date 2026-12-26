import { Criterion } from "@/features/eval/types/criterion";
import type { CriterionScores } from "@/features/eval/types/criterion-scores";
import { Grade } from "@/features/eval/types/grade";
import { KpiKey } from "@/features/eval/types/kpi-key";
import { MetricUnit } from "@/features/eval/types/metric-unit";
import { Signal } from "@/features/eval/types/signal";
import type { NewIssue } from "@/types/new-issue";

export const CRITERION_LABELS: Record<Criterion, string> = {
  [Criterion.DETECT]: "결함 탐지",
  [Criterion.FALSE_POSITIVE]: "오탐 없음",
  [Criterion.EVIDENCE]: "근거 정확성",
};

interface KpiLabel {
  readonly label: string;
  readonly hint: string;
}

export const KPI_LABELS: Record<KpiKey, KpiLabel> = {
  [KpiKey.ALL_GATES_PASS]: { label: "전체 통과", hint: "모든 채점을 통과한 사례의 비율" },
  [KpiKey.GATE_PASS_RATE]: { label: "채점 통과율", hint: "채점 칸 가운데 통과한 비율" },
  [KpiKey.AXIS_SCORE]: { label: "항목 점수", hint: "세 평가 항목 점수의 평균" },
  [KpiKey.JUDGE_REPRO]: { label: "채점 일관성", hint: "세 번 채점해 판정이 같았던 비율" },
  [KpiKey.LATENCY]: { label: "실행 시간 중간값", hint: "사례 한 번에 걸린 시간의 중간값" },
  [KpiKey.COST]: { label: "비용", hint: "실행과 채점을 합친 비용" },
};

export const GRADE_LABELS: Record<Grade, string> = {
  [Grade.STRONG]: "강함",
  [Grade.ADEQUATE]: "보통",
  [Grade.WEAK]: "약함",
};

export const SIGNAL_LABELS: Record<Signal, string> = {
  [Signal.SIGNAL]: "신호",
  [Signal.NOISE]: "흔들림",
};

export function getCriterionLabel(criterion: string): string {
  return CRITERION_LABELS[criterion as Criterion] ?? criterion;
}

interface Amount {
  readonly amount: number;
  readonly text: string;
}

function makeAmount(value: number, unit: MetricUnit): Amount {
  switch (unit) {
    case MetricUnit.PERCENT: {
      const amount: number = Math.round(value * 1000) / 10;
      return { amount: amount, text: `${amount}%` };
    }
    case MetricUnit.SCORE: {
      const amount: number = Math.round(value * 100);
      return { amount: amount, text: `${amount}` };
    }
    case MetricUnit.SECONDS: {
      const amount: number = Math.round(value);
      return { amount: amount, text: `${amount}초` };
    }
    case MetricUnit.USD: {
      const amount: number = Math.round(value * 100) / 100;
      return { amount: amount, text: `$${amount.toFixed(2)}` };
    }
  }
}

export function makeValueText(value: number | null, unit: MetricUnit): string {
  return value === null ? "-" : makeAmount(value, unit).text;
}

export function makeDeltaText(now: number | null, before: number | null, unit: MetricUnit): string {
  if (now === null || before === null) {
    return "";
  }
  const { amount, text }: Amount = makeAmount(Math.abs(now - before), unit);
  if (amount === 0) {
    return "±0";
  }
  const suffix: string = unit === MetricUnit.PERCENT ? "p" : unit === MetricUnit.SCORE ? "점" : "";
  return `${now > before ? "▲" : "▼"}${text}${suffix}`;
}

// GitHub 이슈 본문은 65536자까지 받는다
const ISSUE_BODY_MAX_LENGTH: number = 60000;

export function makePercentText(score: number | null | undefined): string {
  return score === null || score === undefined ? "-" : `${Math.round(score * 100)}%`;
}

export function makeChangeText(now: number | null | undefined, before: number | null | undefined): string {
  if (now === null || now === undefined || before === null || before === undefined) {
    return "";
  }
  const points: number = Math.round((now - before) * 100);
  if (points === 0) {
    return "±0";
  }
  return points > 0 ? `+${points}%p` : `${points}%p`;
}

export function getScore(scores: CriterionScores, criterion: Criterion): number | null {
  return scores[criterion] ?? null;
}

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
  return { title: `${skill} 스킬을 Eval 실패 로그로 고치기`, body: body.slice(0, ISSUE_BODY_MAX_LENGTH) };
}
