import type { JSX } from "react";
import { type UseQueryResult } from "@tanstack/react-query";

import { CLAUDE_MODELS } from "@/config/claude";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { type SettingGroup, SettingsGroupsForm } from "@/features/settings/components/settings-form";
import { FieldKind } from "@/features/settings/types/field-kind";
import type { SettingField } from "@/features/settings/types/setting-field";
import baseStyles from "@/components/ui/base.module.css";
import { useGetAgents } from "@/hooks/use-get-agents";

export function SettingsAgentRoute(): JSX.Element {
  const agentsQuery: UseQueryResult<string[], Error> = useGetAgents();
  // 실패한 조회를 다시 받는 동안 isPending 이 되어, 그때 폼을 떼면 고치던 값이 사라진다
  if (!agentsQuery.isFetched) {
    return <QueryLoading />;
  }
  const groups: SettingGroup[] = [MODEL_GROUP];
  if (agentsQuery.data !== undefined) {
    groups.push(makeAgentGroup(agentsQuery.data));
  }
  return (
    <>
      <SettingsGroupsForm groups={groups} />
      {agentsQuery.isLoadingError ? <QueryErrorNotice error={agentsQuery.error} /> : <></>}
    </>
  );
}

function makeAgentGroup(agents: readonly string[]): SettingGroup {
  return {
    title: "서브 에이전트",
    description: "큰 일을 서브 에이전트에게 나눠 맡길지, 역할마다 어느 역할 파일(.claude/agents)을 따를지 정해요.",
    notice: agents.length === 0 && <NoAgents />,
    fields: makeAgentFields(agents),
  };
}

function NoAgents(): JSX.Element {
  return <EmptyState compact title=".claude/agents 에 역할 파일이 아직 없어요." description="역할 파일을 넣으면 아래에서 고를 수 있어요." />;
}

const MODEL_FIELDS: SettingField[] = [
  makeModelField("CLAUDE_MODEL", "공통 모델", "Claude Code 기본 (기본)", "따로 정하지 않은 역할이 모두 이 모델을 써요."),
  makeModelField("CLAUDE_WORK_MODEL", "일꾼", "공통 모델을 따름 (기본)", "이슈를 받아 코드를 고치고 PR 을 여는 역할이에요."),
  makeModelField("CLAUDE_TEST_MODEL", "테스터", "공통 모델을 따름 (기본)", "일꾼이 고친 코드에 테스트를 더하고 돌려 보는 역할이에요."),
  makeModelField("CLAUDE_REVIEW_MODEL", "리뷰어", "공통 모델을 따름 (기본)", "PR 을 읽고 고칠 점을 짚는 역할이에요."),
  makeModelField("CLAUDE_WORKSPACE_MODEL", "새 이슈 대화", "공통 모델을 따름 (기본)", "「새 이슈」 화면에서 사람과 대화하며 이슈 초안을 쓰는 역할이에요."),
];

const MODEL_GROUP: SettingGroup = { title: "모델", fields: MODEL_FIELDS };

function makeModelField(name: string, label: string, emptyText: string, help: string): SettingField {
  return {
    name,
    label,
    kind: FieldKind.SELECT,
    options: [
      { value: "", label: emptyText },
      ...CLAUDE_MODELS.map((model) => ({
        value: model.value,
        label: `${model.name} — ${model.help}`,
      })),
    ],
    help,
  };
}

function makeAgentFields(agents: readonly string[]): SettingField[] {
  const hasAgents: boolean = agents.length > 0;
  const agentOptions = agents.map((agent: string) => ({ value: agent, label: agent }));
  const options = [{ value: "", label: "역할 파일 없이 (기본)" }, ...agentOptions];

  return [
    {
      name: "CLAUDE_SUBAGENTS",
      label: "서브 에이전트 부르기",
      kind: FieldKind.CHECKBOX,
      checkedValue: "on",
      uncheckedValue: "",
      help: "켜면 일꾼, 테스터, 새 이슈 대화가 일을 나눠 맡겨요.",
      engineDefaultText: "꺼짐",
    },
    {
      name: "CLAUDE_NODE_AGENTS",
      label: "일꾼이 따를 역할 파일",
      kind: FieldKind.TEXT,
      placeholder: "예: code=lead fix=lead",
      help: (
        <>
          처음 고칠 때는 code=파일 이름, 리뷰·테스트 뒤 다시 고칠 때는 fix=파일 이름으로 적어요. 둘 다 적을 때는 사이를 띄어요.
          {hasAgents ? (
            <>
              {" "}
              쓸 수 있는 역할 파일: <span className={baseStyles.data}>{agents.join(", ")}</span>
            </>
          ) : (
            <></>
          )}
        </>
      ),
    },
    {
      name: "CLAUDE_TEST_AGENT",
      label: "테스터가 따를 역할 파일",
      kind: FieldKind.SELECT,
      options,
      disabled: !hasAgents,
      help: hasAgents ? "테스터가 이 역할 파일의 지시를 따라 일해요." : undefined,
    },
    {
      name: "CLAUDE_REVIEW_AGENT",
      label: "리뷰어가 따를 역할 파일",
      kind: FieldKind.SELECT,
      options,
      disabled: !hasAgents,
      help: hasAgents ? "리뷰어가 이 역할 파일의 지시를 따라 PR 을 봐요." : undefined,
    },
  ];
}
