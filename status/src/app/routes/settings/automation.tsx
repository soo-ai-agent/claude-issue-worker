import type { JSX } from "react";
import { useSearchParams } from "react-router-dom";

import { SubMenu, type SubMenuItem } from "@/components/layouts/sub-menu";
import { SettingsForm } from "@/features/settings/components/settings-form";
import { FieldKind, type SettingField, type SettingGroup } from "@/features/settings/types/setting-field";
import {
  checkNonNegativeNumber, checkPositiveInteger, checkRatio, checkTimeZone,
} from "@/features/settings/utils/setting-checks";
import styles from "@styles/app/routes/settings/settings.module.css";

// 모델 고르기 칸의 항목. 빈 값은 엔진 기본값이라 맨 앞에 둔다
function modelOptions(defaultModel: string): readonly (readonly [string, string])[] {
  return [["", `${defaultModel} (기본)`], ["opus", "opus"], ["sonnet", "sonnet"], ["haiku", "haiku"]];
}

const BEFORE_PR_FIELDS: readonly SettingField[] = [
  {
    name: "CLAUDE_MAX_ROUNDS",
    label: "다시 고치는 횟수",
    kind: FieldKind.NUMBER,
    unit: "회",
    defaultValue: "3",
    help: "리뷰 지적이나 테스트 실패가 나오면 일꾼이 다시 고쳐요. 리뷰와 테스트를 따로 세고, 다 쓰면 사람에게 넘겨요.",
    check: checkPositiveInteger,
  },
];

const AFTER_PR_FIELDS: readonly SettingField[] = [
  {
    name: "CLAUDE_AFTER_PR",
    label: "PR 뒤 자동화 켜기",
    kind: FieldKind.CHECKBOX,
    checkedValue: "",
    uncheckedValue: "off",
    defaultValue: "켜짐",
    help: "리뷰를 통과한 PR 의 CI 결과를 지켜봐요. 실패하면 일꾼이 고치고, 통과하면 병합 관문을 봐요. 끄면 바로 사람에게 넘겨요.",
  },
  {
    name: "CLAUDE_CI_FIX_MAX",
    label: "CI 실패를 자동으로 고치는 횟수",
    kind: FieldKind.NUMBER,
    unit: "회",
    defaultValue: "2",
    help: "이 횟수를 다 써도 CI 가 실패하면 사람에게 넘겨요.",
    check: checkPositiveInteger,
  },
];

const MERGE_FIELDS: readonly SettingField[] = [
  {
    name: "CLAUDE_AUTO_MERGE",
    label: "자동 병합",
    kind: FieldKind.SELECT,
    // "true" 는 예전에 쓰던 켜기 값이에요(엔진은 on 과 같게 읽어요)
    options: [
      ["", "관찰만 (기본)"],
      ["off", "끄기 — 관문 없이 통과 라벨만 붙여요"],
      ["observe", "관찰만 — 관문 결과만 남기고 사람이 병합해요"],
      ["on", "켜기 — 관문을 모두 지나면 봇이 병합해요"],
      ["true", "켜기 (예전 값 true)"],
    ],
    help: "처음에는 「관찰만」으로 두고 관문 결과를 몇 번 본 뒤 켜는 것을 권해요.",
  },
  {
    name: "CLAUDE_MERGE_MAX_LINES",
    label: "바뀐 줄 상한",
    kind: FieldKind.NUMBER,
    unit: "줄",
    defaultValue: "500",
    help: "이보다 많이 바뀐 PR 은 사람이 병합해요.",
    check: checkPositiveInteger,
  },
  {
    name: "CLAUDE_MERGE_MAX_FILES",
    label: "바뀐 파일 상한",
    kind: FieldKind.NUMBER,
    unit: "개",
    defaultValue: "30",
    help: "이보다 많은 파일을 고친 PR 은 사람이 병합해요.",
    check: checkPositiveInteger,
  },
  {
    name: "CLAUDE_MERGE_DAILY_CAP",
    label: "하루 자동 병합 수",
    kind: FieldKind.NUMBER,
    unit: "건",
    defaultValue: "10",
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
    defaultValue: "Asia/Seoul",
    help: "「하루 자동 병합 수」를 셀 때 하루가 바뀌는 기준이에요.",
    check: checkTimeZone,
  },
];

const EVAL_FIELDS: readonly SettingField[] = [
  {
    name: "CLAUDE_EVAL_MODEL",
    label: "스킬을 돌릴 모델",
    kind: FieldKind.SELECT,
    options: modelOptions("sonnet"),
    help: "바꾸면 이전 결과와 조건이 달라져서, 바꾼 뒤 첫 실행은 이전 점수와 견주지 않아요.",
  },
  {
    name: "CLAUDE_EVAL_JUDGE_MODEL",
    label: "채점 모델",
    kind: FieldKind.SELECT,
    options: modelOptions("haiku"),
    help: "결과가 기준에 맞는지 점수를 매기는 모델이에요.",
  },
  {
    name: "CLAUDE_EVAL_RUNS",
    label: "사례마다 돌리는 횟수",
    kind: FieldKind.NUMBER,
    unit: "회",
    defaultValue: "3",
    help: "여러 번 돌려 평균을 내면 점수가 덜 흔들려요. 많을수록 비용이 늘어요.",
    check: checkPositiveInteger,
  },
  {
    name: "CLAUDE_EVAL_MARGIN",
    label: "봐주는 점수 폭",
    kind: FieldKind.NUMBER,
    defaultValue: "0.1",
    help: "채점은 매번 조금씩 흔들려요. 어느 기준 점수든 이전보다 이 폭(0~1)을 넘게 떨어지면 PR 을 막아요.",
    check: checkRatio,
  },
  {
    name: "CLAUDE_EVAL_MIN_SCORE",
    label: "전체 점수 최소",
    kind: FieldKind.NUMBER,
    defaultValue: "0",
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
    defaultValue: "claude-eval.yml",
    help: ".github/workflows 안의 파일 이름이에요. 바꾼 적이 없으면 그대로 두면 돼요.",
  },
];

// 하위 탭 이름은 제목보다 짧게 쓴다
interface AutomationGroup extends SettingGroup {
  readonly tab: string;
}

const GROUPS: readonly AutomationGroup[] = [
  {
    title: "PR 전 — 다시 고치기",
    tab: "다시 고치기",
    description: "PR 을 열기 전에 리뷰어와 테스터가 문제를 찾으면 일꾼이 몇 번까지 다시 고칠지 정해요.",
    fields: BEFORE_PR_FIELDS,
  },
  {
    title: "PR 뒤 — CI 지켜보기",
    tab: "CI 지켜보기",
    description: "PR 을 연 뒤 CI(자동 검사)가 실패하면 엔진이 어떻게 할지 정해요.",
    fields: AFTER_PR_FIELDS,
  },
  {
    title: "자동 병합",
    tab: "자동 병합",
    description: "CI 를 통과한 PR 을 봇이 병합해도 될지 정해요.",
    fields: MERGE_FIELDS,
  },
  {
    title: "스킬 채점(Eval)",
    tab: "스킬 채점",
    description: "스킬을 바꾼 PR 마다 정해 둔 사례로 스킬을 돌려 점수를 매겨요. 점수가 떨어지면 PR 을 막아요.",
    fields: EVAL_FIELDS,
  },
];

// 설정이 길어 하위 탭으로 하나씩 보인다. 고른 탭은 주소(?part=)에 둔다. 첫 탭은 흐름 안내
const FLOW_PART: string = "flow";
const PART_NAMES: readonly string[] = ["rework", "ci", "merge", "eval"];

export function SettingsAutomationRoute(): JSX.Element {
  const [searchParams] = useSearchParams();
  const asked: string | null = searchParams.get("part");
  const part: string = asked !== null && PART_NAMES.includes(asked) ? asked : FLOW_PART;
  const items: SubMenuItem[] = [[FLOW_PART, "흐름"] as const, ...GROUPS.map((group: AutomationGroup, index: number) => [PART_NAMES[index], group.tab] as const)]
    .map(([name, label]: readonly [string, string]): SubMenuItem => ({
      to: `?part=${name}`,
      label: label,
      isActive: (): boolean => part === name,
    }));
  const group: AutomationGroup | undefined = GROUPS[PART_NAMES.indexOf(part)];
  return (
    <>
      <SubMenu items={items} label="자동화 설정 하위 탭" level={2} />
      {group === undefined
        ? (
          <section className={styles.note} aria-labelledby="settings-automation-flow">
            <h3 id="settings-automation-flow">이슈가 PR 이 되기까지</h3>
            <ol className={styles.flow}>
              <li><strong>계획</strong> 일꾼이 계획을 세워 이슈에 코멘트로 남겨요.</li>
              <li><strong>구현</strong> 사람을 기다리지 않고 바로 코드를 고쳐요.</li>
              <li><strong>리뷰·테스트</strong> 문제가 있으면 정한 횟수까지 다시 고쳐요. 「다시 고치기」 탭에서 정해요.</li>
              <li><strong>PR 뒤</strong> CI 를 지켜보고(「CI 지켜보기」), 관문을 지나면 병합해요(「자동 병합」).</li>
            </ol>
            <p>계획이 생각과 다르면 이슈에 코멘트로 알려 주세요. 다음 차례에 반영해요.</p>
          </section>
        )
        : <SettingsForm key={group.title} title={group.title} description={group.description} fields={group.fields} />}
    </>
  );
}
