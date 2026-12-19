import type { JSX } from "react";

import { SettingsForm } from "@/features/settings/components/settings-form";
import { FieldKind, type SettingField } from "@/features/settings/types/setting-field";
import { checkPositiveInteger, checkTimeZone } from "@/features/settings/utils/setting-checks";
import styles from "@styles/app/routes/settings/settings.module.css";

const BEFORE_PR_FIELDS: readonly SettingField[] = [
  {
    name: "CLAUDE_MAX_ROUNDS",
    label: "테스트·리뷰 재작업 횟수",
    kind: FieldKind.TEXT,
    placeholder: "3",
    check: checkPositiveInteger,
  },
];

const AFTER_PR_FIELDS: readonly SettingField[] = [
  {
    name: "CLAUDE_AFTER_PR",
    label: "PR 뒤 자동화",
    kind: FieldKind.CHECKBOX,
    checkedValue: "",
    uncheckedValue: "off",
    help: "리뷰를 통과한 PR 의 CI 를 보고, 실패하면 일꾼이 고치고, 통과하면 병합 관문을 봐요. 끄면 바로 사람에게 넘겨요.",
  },
  { name: "CLAUDE_CI_FIX_MAX", label: "CI 실패 자동 수정 횟수", kind: FieldKind.TEXT, placeholder: "2" },
];

const MERGE_FIELDS: readonly SettingField[] = [
  {
    name: "CLAUDE_AUTO_MERGE",
    label: "자동 병합",
    kind: FieldKind.SELECT,
    // "true" 는 예전에 쓰던 켜기 값이에요(엔진은 on 과 같게 읽어요)
    options: [["", "관찰만 (기본)"], ["off", "끄기"], ["observe", "관찰만"], ["on", "켜기"], ["true", "켜기 (예전 값 true)"]],
    help: "관찰은 관문 결과만 남기고 머지는 사람이 해요. 켜면 관문을 모두 지난 PR 을 봇이 병합해요.",
  },
  { name: "CLAUDE_MERGE_MAX_LINES", label: "바뀐 줄 상한", kind: FieldKind.TEXT, placeholder: "500" },
  { name: "CLAUDE_MERGE_MAX_FILES", label: "바뀐 파일 상한", kind: FieldKind.TEXT, placeholder: "30" },
  { name: "CLAUDE_MERGE_DAILY_CAP", label: "하루 자동 병합 수", kind: FieldKind.TEXT, placeholder: "10" },
  {
    name: "CLAUDE_MERGE_RISK_PATHS",
    label: "더할 위험 경로",
    kind: FieldKind.TEXT,
    placeholder: "src/payments/*",
    help: "이 경로를 고친 PR 은 사람이 병합해요. CI, .claude, 마이그레이션, 의존성 파일은 늘 위험 경로예요.",
  },
  {
    name: "CLAUDE_TIME_ZONE",
    label: "하루를 셀 시간대",
    kind: FieldKind.TEXT,
    placeholder: "Asia/Seoul",
    check: checkTimeZone,
  },
];

const EVAL_FIELDS: readonly SettingField[] = [
  {
    name: "CLAUDE_EVAL_MODEL",
    label: "Eval 실행 모델",
    kind: FieldKind.SELECT,
    options: [["", "sonnet (기본)"], ["opus", "opus"], ["sonnet", "sonnet"], ["haiku", "haiku"]],
    help: "스킬을 돌릴 모델이에요. 바꾸면 이전 결과와 조건이 달라져 한 번은 견주지 않아요.",
  },
  {
    name: "CLAUDE_EVAL_JUDGE_MODEL",
    label: "채점 모델",
    kind: FieldKind.SELECT,
    options: [["", "haiku (기본)"], ["opus", "opus"], ["sonnet", "sonnet"], ["haiku", "haiku"]],
  },
  { name: "CLAUDE_EVAL_RUNS", label: "사례당 반복", kind: FieldKind.TEXT, placeholder: "3" },
  {
    name: "CLAUDE_EVAL_MARGIN",
    label: "떨어져도 봐주는 폭",
    kind: FieldKind.TEXT,
    placeholder: "0.1",
    help: "기준 점수가 이전보다 이만큼(0~1)을 넘게 떨어지면 PR 을 막아요. LLM 채점은 매번 조금씩 흔들려요.",
  },
  { name: "CLAUDE_EVAL_MIN_SCORE", label: "전체 점수 최소", kind: FieldKind.TEXT, placeholder: "0" },
  { name: "CLAUDE_EVAL_MAX_COST", label: "한 번 실행 비용 상한(USD)", kind: FieldKind.TEXT, placeholder: "비우면 없음" },
  { name: "CLAUDE_EVAL_WORKFLOW", label: "Eval 워크플로 파일", kind: FieldKind.TEXT, placeholder: "claude-eval.yml" },
];

export function SettingsAutomationRoute(): JSX.Element {
  return (
    <>
      <section className={styles.card}>
        <h3>PR 전 두 확인</h3>
        <p>
          이 엔진은 계획을 세운 뒤(설계 확인)와 리뷰를 통과한 뒤(리뷰 확인)에 사람을 기다리지 않고 늘 자동으로 넘어가요.
          계획은 이슈에 코멘트로 남고, 다르면 코멘트로 알려 주면 다음 차례에 반영해요.
        </p>
      </section>
      <SettingsForm title="PR 전" fields={BEFORE_PR_FIELDS} />
      <SettingsForm title="PR 뒤 자동화" fields={AFTER_PR_FIELDS} />
      <SettingsForm title="자동 병합" fields={MERGE_FIELDS} />
      <SettingsForm title="스킬 Eval" fields={EVAL_FIELDS} />
    </>
  );
}
