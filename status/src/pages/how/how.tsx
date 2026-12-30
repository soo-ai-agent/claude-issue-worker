// 「동작 방식」 화면. 이슈 하나가 거치는 단계와 역할,, 역할이 붙이는 라벨의 뜻을 설명한다
import { Link } from "react-router-dom";

import { PageHeader } from "@/components/layouts/page-header";
import tableStyles from "@/components/ui/data-table.module.css";
import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import { ENGINE_REPOSITORY_URL } from "@/config/dashboard";
import { EngineLabel, type Handoff, LABEL_INFOS, ROLES, type Role, RoleKey } from "@/config/engine";
import {
  AUTOMATION_PATH,
  getAutomationSettingsPath,
  LOGS_PATH,
  SETTINGS_PATH,
  SETTINGS_SYSTEM_PATH,
  TESTS_PATH,
} from "@/config/paths";
import styles from "@/features/dashboard/components/how/how.module.css";
import { Stage } from "@/features/dashboard/types";
import { MODULE_TEXT, STAGE_TEXT } from "@/features/dashboard/utils/stage";
import { StatusTone } from "@/types/shared";

// 홈과 이슈 화면의 순서 띠와 같은 단계 이름에 그 단계를 맡은 역할을 붙인다. 예: 「작업 · 일꾼」
const ROLE_STAGES = [Stage.QUEUE, Stage.WORK, Stage.TEST, Stage.REVIEW, Stage.CI];
const ROLE_STEPS = ROLE_STAGES.map((stage) => `${STAGE_TEXT[stage]} · ${MODULE_TEXT[stage]}`);
const FLOW_STEPS = [
  ...ROLE_STEPS,
  `${STAGE_TEXT[Stage.MERGE]} · 사람 또는 자동`,
  STAGE_TEXT[Stage.CLOSED],
];

const FLOW_DOCS_URL = `${ENGINE_REPOSITORY_URL}/blob/main/docs/flow.md#한눈에-보기`;

const TONE_BY_LABEL: Record<EngineLabel, StatusTone> = {
  [EngineLabel.CLAUDE]: StatusTone.IDLE,
  [EngineLabel.SENT]: StatusTone.IDLE,
  [EngineLabel.WORKING]: StatusTone.IDLE,
  [EngineLabel.LIMIT]: StatusTone.WAITING,
  [EngineLabel.TESTING]: StatusTone.IDLE,
  [EngineLabel.REVIEWING]: StatusTone.IDLE,
  [EngineLabel.FIXING]: StatusTone.WAITING,
  [EngineLabel.CI]: StatusTone.IDLE,
  [EngineLabel.PASSED]: StatusTone.OK,
  [EngineLabel.HALTED]: StatusTone.FAILED,
};

const AGENT_SETTINGS = { label: "설정", to: `${SETTINGS_PATH}/agent` };
// 착수와 정리는 지켜보기와 한 파일로 돌아, 「자동화」에서 셋이 함께 켜지고 꺼진다.
// 지켜보기만 끄는 칸(「PR 뒤 자동화 켜기」)은 설정의 「CI 지켜보기」 탭에 있다
const ON_OFF = { label: "켜고 끄기", to: AUTOMATION_PATH };

// 역할마다 사람이 손댈 수 있는 곳
const ROLE_PLACES: Record<RoleKey, { label: string; to: string }> = {
  [RoleKey.DISPATCH]: ON_OFF,
  [RoleKey.WORK]: AGENT_SETTINGS,
  [RoleKey.TEST]: { label: "설정", to: `${TESTS_PATH}/settings` },
  [RoleKey.REVIEW]: AGENT_SETTINGS,
  [RoleKey.WATCH]: { label: "설정", to: getAutomationSettingsPath("ci") },
  [RoleKey.CLEANUP]: ON_OFF,
  [RoleKey.EVAL]: { label: "설정", to: getAutomationSettingsPath("eval") },
  [RoleKey.WORKSPACE]: AGENT_SETTINGS,
};

export function HowRoute() {
  return (
    <>
      <PageHeader
        title="동작 방식"
        description="이슈 하나가 PR 이 되기까지 거치는 단계와 역할이에요."
      />
      <RoleFlow />
      <LabelDictionary />
      {ROLES.map((role) => (
        <RoleCard key={role.key} role={role} />
      ))}
    </>
  );
}

function RoleFlow() {
  return (
    <Section title="흐름">
      <ol className={styles.flow}>
        {FLOW_STEPS.map((step) => (
          <li key={step}>{step}</li>
        ))}
      </ol>
      <p className={styles.flowNote}>
        기본 설정에서 테스트 실패와 리뷰 지적은 각각 3번째 판정에서 멈추고, CI 실패는 2번까지
        고쳐요. 멈추면 사람을 기다려요.
      </p>
      <p className={styles.flowNote}>
        <a href={FLOW_DOCS_URL} target="_blank" rel="noopener noreferrer">
          전체 흐름을 그림으로 보기(새 탭)
        </a>
        {" · "}
        <Link to={SETTINGS_SYSTEM_PATH}>이 저장소에 설치된 역할 보기</Link>
      </p>
    </Section>
  );
}

function LabelDictionary() {
  return (
    <Section title="라벨 사전" card={false}>
      <p className={styles.tableHint}>표는 옆으로 밀어 볼 수 있어요.</p>
      <div className={tableStyles.scroll}>
        <table className={`${tableStyles.table} ${styles.labelTable}`}>
          <thead>
            <tr>
              <th>라벨</th>
              <th>어디에</th>
              <th>누가 붙이나</th>
              <th>뜻</th>
              <th>사람이 할 일</th>
            </tr>
          </thead>
          <tbody>
            {LABEL_INFOS.map((info) => (
              <tr key={info.label}>
                <td>
                  <StatusBadge tone={TONE_BY_LABEL[info.label]} label={info.label} />
                </td>
                <td>{info.where}</td>
                <td>{info.addedBy}</td>
                <td>{info.meaning}</td>
                <td>{info.personTodo}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}

function RoleCard({ role }: { role: Role }) {
  return (
    <Section title={role.name} id={role.key} actions={<RoleLinks role={role} />}>
      <p className={styles.trigger}>
        <TextWithCode text={role.trigger} />
      </p>
      <details className={styles.detail}>
        <summary>하는 일 자세히</summary>
        <div className={styles.rows}>
          <h4 className={styles.rowTitle}>하는 일</h4>
          <ol className={styles.rowBody}>
            {role.steps.map((step) => (
              <li key={step}>
                <TextWithCode text={step} />
              </li>
            ))}
          </ol>
          <h4 className={styles.rowTitle}>넘겨줌</h4>
          {role.handoffs.length === 0 ? (
            <p className={styles.rowBody}>다른 역할에 넘기지 않아요.</p>
          ) : (
            <ul className={styles.handoffList}>
              {role.handoffs.map((handoff) => (
                <HandoffRow key={handoff.when} handoff={handoff} />
              ))}
            </ul>
          )}
        </div>
      </details>
    </Section>
  );
}

// 역할 카드 머리의 링크 둘. 카드마다 글자가 같아, 화면 읽기 프로그램에는 역할 이름을 붙여 읽어 준다
function RoleLinks({ role }: { role: Role }) {
  const place = ROLE_PLACES[role.key];
  return (
    <span className={styles.roleLinks}>
      <Link to={place.to} aria-label={`${role.name} ${place.label}`}>
        {place.label}
      </Link>
      {" · "}
      <Link to={`${LOGS_PATH}?role=${role.key}`} aria-label={`${role.name} 로그`}>
        로그
      </Link>
    </span>
  );
}

// 「이럴 때 → 이 라벨을 붙이고 → 이 역할에게」 한 줄
function HandoffRow({ handoff }: { handoff: Handoff }) {
  return (
    <li className={styles.handoff}>
      <TextWithCode text={handoff.when} />
      <span aria-hidden="true">→</span>
      <span className="sr-only">붙는 라벨:</span>
      {handoff.labels.length === 0 && <span className={styles.none}>라벨 없음</span>}
      {handoff.labels.map((label) => (
        <StatusBadge key={label} tone={TONE_BY_LABEL[label]} label={label} />
      ))}
      <span aria-hidden="true">→</span>
      <span className="sr-only">다음:</span>
      <strong>{getRoleName(handoff.nextRole)}</strong>
    </li>
  );
}

// 백틱(`)으로 감싼 곳을 코드 모양으로 보여 준다. 예: "`claude` 라벨을 붙이면"
function TextWithCode({ text }: { text: string }) {
  // 백틱으로 자르면 짝수 번째는 바깥 글이고 홀수 번째는 감싼 글이다
  const parts = text.split("`");
  return parts.map((part, index) => (index % 2 === 1 ? <code key={index}>{part}</code> : part));
}

// 다음 역할이 없으면(null) 사람이 이어받는다
function getRoleName(key: RoleKey | null): string {
  const role = ROLES.find((item) => item.key === key);
  return role?.name ?? "사람";
}
