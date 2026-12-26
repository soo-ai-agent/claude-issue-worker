import type { JSX } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { SettingsForm } from "@/features/settings/components/settings-form";
import { type AgentSettingsView, useAgentSettings } from "@/features/settings/hooks/use-agent-settings";
import { FieldKind } from "@/features/settings/types/field-kind";
import type { SettingField } from "@/features/settings/types/setting-field";
import { MODEL_FIELDS } from "@/features/settings/utils/model-fields";

const NO_AGENTS: JSX.Element = (
  <EmptyState
    compact
    title=".claude/agents 에 역할 파일이 아직 없어요."
    description="역할 파일을 넣으면 아래에서 역할을 고를 수 있어요."
  />
);

function makeAgentFields(agents: readonly string[]): SettingField[] {
  const options: readonly (readonly [string, string])[] = [["", "역할 없이 (기본)"], ...agents.map((agent: string): readonly [string, string] => [agent, agent])];
  const hasAgents: boolean = agents.length > 0;
  return [
    {
      name: "CLAUDE_SUBAGENTS",
      label: "서브 에이전트 부르기",
      kind: FieldKind.CHECKBOX,
      checkedValue: "on",
      uncheckedValue: "",
      help: "켜면 일꾼, 테스터, 「대화로 작업」이 일을 나눠 맡겨요.",
      defaultValue: "꺼짐",
    },
    {
      name: "CLAUDE_NODE_AGENTS",
      label: "일꾼 단계별 역할",
      kind: FieldKind.TEXT,
      placeholder: "예: code=lead fix=lead",
      help: (
        <>
          「단계=역할」을 띄어쓰기로 이어 적어요. code 는 처음 고칠 때, fix 는 리뷰·테스트 뒤 다시 고칠 때예요.
          {hasAgents ? <> 쓸 수 있는 역할: <span className="data">{agents.join(", ")}</span></> : null}
        </>
      ),
    },
    {
      name: "CLAUDE_TEST_AGENT",
      label: "테스터 역할",
      kind: FieldKind.SELECT,
      options: options,
      disabled: !hasAgents,
      help: hasAgents ? "테스터가 이 역할의 지시를 따라 일해요." : undefined,
    },
    {
      name: "CLAUDE_REVIEW_AGENT",
      label: "리뷰어 역할",
      kind: FieldKind.SELECT,
      options: options,
      disabled: !hasAgents,
      help: hasAgents ? "리뷰어가 이 역할의 지시를 따라 PR 을 봐요." : undefined,
    },
  ];
}

export function AgentSettings(): JSX.Element {
  const view: AgentSettingsView = useAgentSettings();
  return (
    <>
      <SettingsForm title="모델" fields={MODEL_FIELDS} />
      {view.status === "pending" ? <QueryLoading /> : null}
      {view.status === "error" ? <QueryErrorNotice error={view.error} /> : null}
      {view.status === "success"
        ? (
          <SettingsForm
            title="서브 에이전트"
            description="큰 일을 다른 역할에게 나눠 맡길지 정해요."
            notice={view.agents.length === 0 ? NO_AGENTS : undefined}
            fields={makeAgentFields(view.agents)}
          />
        )
        : null}
    </>
  );
}
