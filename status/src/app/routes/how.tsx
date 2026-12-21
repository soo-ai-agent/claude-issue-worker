import type { JSX, ReactNode } from "react";

import { PageHeader } from "@/components/layouts/page-header";
import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import { EngineLabel, type Handoff, LABEL_INFOS, type LabelInfo, ROLES, type Role, RoleKey } from "@/config/engine";
import { StatusTone } from "@/types/status-tone";
import tableStyles from "@styles/components/ui/data-table.module.css";
import own from "@styles/app/routes/how.module.css";

const FLOW: readonly string[] = ["착수", "일꾼", "테스터", "리뷰어", "지켜보기", "병합(사람 또는 자동)"];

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

function roleName(key: RoleKey | null): string {
  return ROLES.find((role: Role) => role.key === key)?.name ?? "사람";
}

/** 문구 안의 `…` 를 코드 글꼴로 보여 줍니다. */
function withCode(text: string): ReactNode[] {
  return text.split("`").map((part: string, index: number) => (index % 2 === 1 ? <code key={index}>{part}</code> : part));
}

function LabelBadges({ labels }: { labels: readonly EngineLabel[] }): JSX.Element {
  if (labels.length === 0) {
    return <span className={own.none}>라벨 없음</span>;
  }
  return <>{labels.map((label: EngineLabel) => <StatusBadge key={label} tone={TONE_BY_LABEL[label]} label={label} />)}</>;
}

function RoleCard({ role }: { role: Role }): JSX.Element {
  return (
    <Section title={role.name} description={withCode(`\`${role.workflow}\``)} id={role.key}>
      <div className={own.rows}>
        <h4 className={own.rowTitle}>언제 도나</h4>
        <p className={own.rowBody}>{withCode(role.trigger)}</p>
        <h4 className={own.rowTitle}>하는 일</h4>
        <ol className={own.rowBody}>
          {role.steps.map((step: string) => <li key={step}>{withCode(step)}</li>)}
        </ol>
        <h4 className={own.rowTitle}>넘겨줌</h4>
        {role.handoffs.length === 0
          ? <p className={own.rowBody}>다른 역할에 넘기지 않아요.</p>
          : (
            <ul className={`${own.rowBody} ${own.handoffs}`}>
              {role.handoffs.map((handoff: Handoff) => (
                <li key={handoff.when} className={own.handoff}>
                  {withCode(handoff.when)}
                  <span aria-hidden="true">→</span>
                  <span className="sr-only">붙는 라벨:</span>
                  <LabelBadges labels={handoff.labels} />
                  <span aria-hidden="true">→</span>
                  <span className="sr-only">다음:</span>
                  <strong>{roleName(handoff.next)}</strong>
                </li>
              ))}
            </ul>
          )}
      </div>
    </Section>
  );
}

export function HowRoute(): JSX.Element {
  return (
    <>
      <PageHeader title="동작 방식" description="이슈 하나가 어떤 역할을 거쳐 PR 이 되는지, 역할마다 무엇을 하고 누구에게 넘기는지 보여 줘요." />
      <Section title="흐름">
        <ol className={own.flow}>
          {FLOW.map((step: string) => <li key={step}>{step}</li>)}
        </ol>
        <p className={own.flowNote}>테스트 실패와 리뷰 지적은 각각 <code>CLAUDE_MAX_ROUNDS</code>(기본 3)번째 판정에서 멈춰요. 그 전까지 일꾼이 다시 고쳐요. CI 실패는 <code>CLAUDE_CI_FIX_MAX</code>(기본 2)번까지 고쳐요. 멈추면 사람을 기다려요.</p>
      </Section>
      {ROLES.map((role: Role) => <RoleCard key={role.key} role={role} />)}
      <Section title="라벨 사전" card={false}>
        <div className={tableStyles.scroll}>
          <table className={`${tableStyles.table} ${own.labelTable}`}>
            <thead>
              <tr><th>라벨</th><th>어디에</th><th>누가 붙이나</th><th>뜻</th><th>사람이 할 일</th></tr>
            </thead>
            <tbody>
              {LABEL_INFOS.map((info: LabelInfo) => (
                <tr key={info.label}>
                  <td><StatusBadge tone={TONE_BY_LABEL[info.label]} label={info.label} /></td>
                  <td>{info.where}</td>
                  <td>{info.by}</td>
                  <td>{info.meaning}</td>
                  <td>{info.personTodo}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
    </>
  );
}
