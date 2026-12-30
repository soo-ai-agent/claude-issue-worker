// 「동작 방식」 화면. 이슈 하나가 지나는 길을 그림으로 보여 주고, 역할과 라벨의 뜻을 설명한다
import { PageHeader } from "@/components/layouts/page-header";
import tableStyles from "@/components/ui/data-table.module.css";
import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  EngineLabel,
  type Handoff,
  LABEL_INFOS,
  ROLES,
  type Role,
  type RoleKey,
} from "@/config/engine";
import styles from "@/features/dashboard/components/how/how.module.css";
import { StatusTone } from "@/types/shared";

// 칸의 일을 누가 하나. 사람이 할 일만 색을 달리해 눈에 띄게 한다
enum Actor {
  PERSON = "person",
  AUTO = "auto",
}

interface PathStep {
  actor: Actor;
  name: string;
  todo: string;
  // 다음 칸으로 가는 화살표에 적는 글. 마지막 칸이면 null
  passes: string | null;
}

const PATH_STEPS: PathStep[] = [
  {
    actor: Actor.PERSON,
    name: "이슈 쓰기",
    todo: "「새 이슈」에서 적어요",
    passes: "이슈",
  },
  { actor: Actor.AUTO, name: "착수", todo: "할 이슈를 하나 골라요", passes: "할 일" },
  { actor: Actor.AUTO, name: "일꾼", todo: "코드를 고쳐 PR 로 올려요", passes: "PR" },
  { actor: Actor.AUTO, name: "테스터", todo: "테스트를 만들어 돌려요", passes: "통과" },
  { actor: Actor.AUTO, name: "리뷰어", todo: "바뀐 코드를 읽고 살펴요", passes: "통과" },
  { actor: Actor.AUTO, name: "지켜보기", todo: "자동 검사 결과를 봐요", passes: "통과" },
  { actor: Actor.PERSON, name: "병합", todo: "결과를 보고 합쳐요", passes: null },
];

interface SpecialCase {
  when: string;
  steps: { actor: Actor; todo: string }[];
}

const SPECIAL_CASES: SpecialCase[] = [
  {
    when: "GitHub 에서 이슈를 썼으면",
    steps: [
      { actor: Actor.PERSON, todo: "이슈에 claude 라벨을 붙여요" },
      { actor: Actor.AUTO, todo: "착수가 할 이슈로 골라요" },
    ],
  },
  {
    when: "완료 기준을 적지 않았으면",
    steps: [
      { actor: Actor.AUTO, todo: "착수가 이슈에 질문을 남겨요" },
      { actor: Actor.PERSON, todo: "질문에 있는 양식을 채워 코멘트로 답해요" },
      { actor: Actor.AUTO, todo: "착수가 일꾼에게 맡겨요" },
    ],
  },
  {
    when: "일꾼이 다른 이슈를 하는 중이면",
    steps: [
      { actor: Actor.AUTO, todo: "차례를 기다려요" },
      { actor: Actor.AUTO, todo: "일꾼이 비면 저절로 시작해요" },
    ],
  },
  {
    when: "하는 도중에 바꾸고 싶으면",
    steps: [
      { actor: Actor.PERSON, todo: "이슈에 코멘트로 적어요" },
      { actor: Actor.AUTO, todo: "하던 일을 마친 뒤 이어서 반영해요" },
    ],
  },
  {
    when: "Claude 사용량을 다 썼으면",
    steps: [
      { actor: Actor.AUTO, todo: "하던 일을 멈추고 쉬어요" },
      { actor: Actor.AUTO, todo: "사용량이 다시 차면 저절로 이어요" },
    ],
  },
  {
    when: "자동 병합을 켜 두었으면",
    steps: [
      { actor: Actor.AUTO, todo: "지켜보기가 안전 조건을 확인해요" },
      { actor: Actor.AUTO, todo: "다 맞으면 저절로 병합하고, 아니면 사람에게 넘겨요" },
    ],
  },
];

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

export function HowRoute() {
  return (
    <>
      <PageHeader
        title="동작 방식"
        description="이슈 하나가 끝날 때까지 누가 무엇을 하는지 보여 줘요. PR 은 고친 코드를 합쳐 달라는 요청이에요."
      />
      <PathDiagram />
      <SpecialCaseList />
      <RoleList />
      <LabelDictionary />
    </>
  );
}

function PathDiagram() {
  return (
    <Section title="한눈에 보기" actions={<ActorLegend />}>
      <figure className={styles.figure}>
        <div className={styles.diagram}>
          <ol className={styles.path}>
            {PATH_STEPS.map((step) => (
              <li key={step.name} className={styles.step} data-actor={step.actor}>
                <strong>{step.name}</strong>
                <span className={styles.todo}>{step.todo}</span>
                {step.passes !== null && <span className={styles.passes}>{step.passes}</span>}
              </li>
            ))}
          </ol>
          {/* 테스터, 리뷰어, 지켜보기에서 일꾼으로 돌아가는 선. 같은 뜻을 아래 글로도 적는다 */}
          <div className={styles.fixLine} aria-hidden="true">
            <span>실패</span>
            <span>고칠 점</span>
            <span>실패</span>
          </div>
          <p className={styles.fixText}>
            테스트, 리뷰, 자동 검사에서 통과하지 못하면 일꾼이 고치고 테스트부터 다시 해요
          </p>
          <p className={styles.haltWhen}>여러 번 고쳐도 안 되거나 판단하지 못하면</p>
          <div className={styles.halt} data-actor={Actor.PERSON}>
            <strong>사람 확인</strong>
            <span className={styles.todo}>멈춘 까닭과 할 일을 읽고 그대로 해요</span>
          </div>
          <div className={styles.restartLine} aria-hidden="true" />
          <p className={styles.restartText}>이슈에 코멘트로 답하면 착수부터 다시 해요</p>
        </div>
        <figcaption className={styles.caption}>
          따로 정하지 않았으면 테스트, 리뷰, 자동 검사마다 2번까지 고치고, 그래도 통과하지 못하면
          멈춰요. 답한 뒤에도 횟수는 처음부터 다시 세지 않아요.
        </figcaption>
      </figure>
    </Section>
  );
}

function ActorLegend() {
  return (
    <ul className={styles.legend}>
      <li data-actor={Actor.PERSON}>사람이 할 일</li>
      <li data-actor={Actor.AUTO}>저절로 되는 일</li>
    </ul>
  );
}

function SpecialCaseList() {
  return (
    <Section title="이럴 때는 이렇게 돼요">
      <dl className={styles.cases}>
        {SPECIAL_CASES.map((specialCase) => (
          <div key={specialCase.when} className={styles.case}>
            <dt>{specialCase.when}</dt>
            <dd>
              <ol className={styles.caseSteps}>
                {specialCase.steps.map((step) => (
                  <li key={step.todo} data-actor={step.actor}>
                    {step.todo}
                  </li>
                ))}
              </ol>
            </dd>
          </div>
        ))}
      </dl>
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

function RoleList() {
  return (
    <Section title="역할마다 하는 일" description="역할을 누르면 자세히 볼 수 있어요.">
      <ul className={styles.roles}>
        {ROLES.map((role) => (
          <li key={role.key}>
            <details className={styles.role}>
              <summary>
                <strong>{role.name}</strong>
                <span className={styles.about}>{role.about}</span>
              </summary>
              <RoleDetail role={role} />
            </details>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function RoleDetail({ role }: { role: Role }) {
  return (
    <div className={styles.rows}>
      <h4 className={styles.rowTitle}>언제 도나</h4>
      <p className={styles.rowBody}>
        <TextWithCode text={role.trigger} />
      </p>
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
      <h4 className={styles.rowTitle}>워크플로</h4>
      <p className={styles.rowBody}>
        <code>{role.workflow}</code>
      </p>
    </div>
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
