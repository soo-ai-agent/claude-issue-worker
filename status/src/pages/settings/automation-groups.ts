import { CLAUDE_MODELS } from "@/config/claude";
import type { AutomationPart } from "@/config/paths";
import { FieldKind } from "@/features/settings/types/field-kind";
import type { SettingField } from "@/features/settings/types/setting-field";
import type { SettingOption } from "@/features/settings/types/setting-option";
import { checkNonNegativeNumber, checkPositiveInteger, checkRatio, checkTimeZone } from "@/features/settings/utils/setting-checks";

export interface AutomationGroup {
  part: AutomationPart;
  tab: string;
  title: string;
  description?: string;
  fields: SettingField[];
}

function makeModelOptions(defaultModel: string): SettingOption[] {
  return [{ value: "", label: `${defaultModel} (기본)` }, ...CLAUDE_MODELS.map(({ value }) => ({ value, label: value }))];
}

const BEFORE_PR_FIELDS: SettingField[] = [
  {
    name: "CLAUDE_MAX_ROUNDS",
    label: "멈추기까지의 실패 횟수",
    kind: FieldKind.NUMBER,
    unit: "회",
    engineDefaultText: "3",
    help: "테스트 실패나 리뷰 지적이 이 횟수에 닿으면 멈추고 사람에게 넘겨요. 3이면 두 번까지 다시 고치고 3번째에 멈춰요. 테스트와 리뷰를 따로 세요.",
    check: checkPositiveInteger,
  },
];

const AFTER_PR_FIELDS: SettingField[] = [
  {
    name: "CLAUDE_AFTER_PR",
    label: "PR 뒤 자동화 켜기",
    kind: FieldKind.CHECKBOX,
    checkedValue: "",
    uncheckedValue: "off",
    engineDefaultText: "켜짐",
    help: "CI 가 실패하면 일꾼이 고치고, 통과하면 병합 관문을 봐요. 끄면 바로 사람에게 넘겨요.",
  },
  {
    name: "CLAUDE_CI_FIX_MAX",
    label: "CI 실패를 자동으로 고치는 횟수",
    kind: FieldKind.NUMBER,
    unit: "회",
    engineDefaultText: "2",
    help: "이 횟수를 다 써도 CI 가 실패하면 사람에게 넘겨요.",
    check: checkPositiveInteger,
  },
];

const MERGE_FIELDS: SettingField[] = [
  {
    name: "CLAUDE_AUTO_MERGE",
    label: "자동 병합",
    kind: FieldKind.SELECT,
    options: [
      { value: "", label: "관찰만 (기본)" },
      { value: "off", label: "끄기 — 살피지 않고 바로 사람에게 넘겨요" },
      { value: "observe", label: "관찰만 — 병합 관문의 결과만 남기고 사람이 병합해요" },
      { value: "on", label: "켜기 — 병합 관문을 모두 지나면 봇이 병합해요" },
    ],
    help: "처음에는 「관찰만」으로 두고 결과를 몇 번 본 뒤 켜는 것을 권해요. 개발 브랜치(「대상 프로젝트」 탭)를 따로 정하지 않았으면 아래 「배포 브랜치로 가는 PR 도 자동 병합」도 켜야 봇이 병합해요.",
  },
  {
    name: "CLAUDE_MERGE_TO_DEFAULT",
    label: "배포 브랜치로 가는 PR 도 자동 병합",
    kind: FieldKind.CHECKBOX,
    checkedValue: "true",
    uncheckedValue: "",
    help: "켜면 배포 브랜치(저장소의 기본 브랜치)로 가는 PR 도 병합 관문을 모두 지나면 봇이 병합해요. 끄면 사람이 병합해요.",
    engineDefaultText: "꺼짐",
  },
  {
    name: "CLAUDE_MERGE_MAX_LINES",
    label: "바뀐 줄 상한",
    kind: FieldKind.NUMBER,
    unit: "줄",
    engineDefaultText: "500",
    help: "이보다 많이 바뀐 PR 은 사람이 병합해요.",
    check: checkPositiveInteger,
  },
  {
    name: "CLAUDE_MERGE_MAX_FILES",
    label: "바뀐 파일 상한",
    kind: FieldKind.NUMBER,
    unit: "개",
    engineDefaultText: "30",
    help: "이보다 많은 파일을 고친 PR 은 사람이 병합해요.",
    check: checkPositiveInteger,
  },
  {
    name: "CLAUDE_MERGE_DAILY_CAP",
    label: "하루 자동 병합 수",
    kind: FieldKind.NUMBER,
    unit: "건",
    engineDefaultText: "10",
    help: "하루에 봇이 병합하는 PR 수의 상한이에요. 넘으면 다음 날까지 사람이 병합해요.",
    check: checkPositiveInteger,
  },
  {
    name: "CLAUDE_MERGE_RISK_PATHS",
    label: "사람이 병합할 경로 더하기",
    kind: FieldKind.TEXT,
    placeholder: "예: src/payments/* infra/*",
    help: "이 경로를 고친 PR 은 늘 사람이 병합해요. 여러 개면 띄어쓰기로 나눠요. CI 설정, .claude, 마이그레이션, 의존성 파일은 적지 않아도 늘 들어가요.",
  },
  {
    name: "CLAUDE_TIME_ZONE",
    label: "하루를 셀 시간대",
    kind: FieldKind.TEXT,
    engineDefaultText: "Asia/Seoul",
    help: "「하루 자동 병합 수」를 셀 때 하루가 바뀌는 기준이에요.",
    check: checkTimeZone,
  },
];

const EVAL_FIELDS: SettingField[] = [
  {
    name: "CLAUDE_EVAL_MODEL",
    label: "스킬을 돌릴 모델",
    kind: FieldKind.SELECT,
    options: makeModelOptions("sonnet"),
    help: "바꾸면 이전 결과와 조건이 달라져서, 바꾼 뒤 첫 실행은 이전 점수와 견주지 않아요.",
  },
  {
    name: "CLAUDE_EVAL_JUDGE_MODEL",
    label: "채점 모델",
    kind: FieldKind.SELECT,
    options: makeModelOptions("haiku"),
    help: "결과가 기준에 맞는지 점수를 매기는 모델이에요.",
  },
  {
    name: "CLAUDE_EVAL_RUNS",
    label: "사례마다 돌리는 횟수",
    kind: FieldKind.NUMBER,
    unit: "회",
    engineDefaultText: "3",
    help: "여러 번 돌려 평균을 내면 점수가 덜 흔들려요. 많을수록 비용이 늘어요.",
    check: checkPositiveInteger,
  },
  {
    name: "CLAUDE_EVAL_MARGIN",
    label: "봐주는 점수 폭",
    kind: FieldKind.NUMBER,
    engineDefaultText: "0.1",
    help: "채점은 매번 조금씩 흔들려요. 어느 기준 점수든 이전보다 이 폭(0~1)을 넘게 떨어지면 PR 을 막아요.",
    check: checkRatio,
  },
  {
    name: "CLAUDE_EVAL_MIN_SCORE",
    label: "전체 점수 최소",
    kind: FieldKind.NUMBER,
    engineDefaultText: "0",
    help: "전체 점수(0~1)가 이보다 낮으면 PR 을 막아요. 0 이면 막지 않아요.",
    check: checkRatio,
  },
  {
    name: "CLAUDE_EVAL_MAX_COST",
    label: "한 번 실행 비용 상한",
    kind: FieldKind.NUMBER,
    unit: "USD",
    placeholder: "없음",
    help: "한 번 돌리는 데 이 금액을 넘으면 남은 사례는 돌리지 않고 PR 을 막아요. 비우면 상한이 없어요.",
    check: checkNonNegativeNumber,
  },
  {
    name: "CLAUDE_EVAL_WORKFLOW",
    label: "Eval 워크플로 파일",
    kind: FieldKind.TEXT,
    engineDefaultText: "claude-eval.yml",
    help: ".github/workflows 안의 파일 이름이에요. 바꾼 적이 없으면 그대로 두면 돼요.",
  },
];

export const AUTOMATION_GROUPS: AutomationGroup[] = [
  {
    part: "rework",
    tab: "다시 고치기",
    title: "PR 전 — 다시 고치기",
    fields: BEFORE_PR_FIELDS,
  },
  {
    part: "ci",
    tab: "CI 지켜보기",
    title: "PR 뒤 — CI 지켜보기",
    description: "CI(자동 검사)가 실패하면 어떻게 할지 정해요.",
    fields: AFTER_PR_FIELDS,
  },
  {
    part: "merge",
    tab: "자동 병합",
    title: "자동 병합",
    description: "CI 를 통과한 PR 을 봇이 병합해도 될지 정해요. 병합하기 전에 바뀐 양, 고친 경로 같은 조건을 살피는데, 이 검사를 「병합 관문」이라고 해요.",
    fields: MERGE_FIELDS,
  },
  {
    part: "eval",
    tab: "스킬 채점(Eval)",
    title: "스킬 채점(Eval)",
    description: "스킬을 바꾼 PR 의 점수를 매기고, 떨어지면 PR 을 막아요.",
    fields: EVAL_FIELDS,
  },
];
