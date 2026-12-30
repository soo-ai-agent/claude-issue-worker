// 「설정 › 에이전트」 화면. 역할마다 쓸 모델과, 일을 나눠 맡길 서브 에이전트를 정한다
import { useQuery } from "@tanstack/react-query";

import { CLAUDE_MODELS } from "@/config/claude";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { SettingsGroupsForm } from "@/features/settings/components/settings-form";
import { FieldKind, type SettingField } from "@/features/settings/types";
import { agentsOptions } from "@/lib/github/setup";

export function SettingsAgentRoute() {
  const agentsQuery = useQuery(agentsOptions());
  if (agentsQuery.isPending) {
    return <QueryLoading />;
  }
  const modelGroup = { title: "모델", fields: MODEL_FIELDS };
  // 역할 파일 목록을 읽지 못해도 모델은 고칠 수 있게 한다
  if (agentsQuery.isLoadingError) {
    return (
      <>
        <SettingsGroupsForm groups={[modelGroup]} />
        <QueryErrorNotice error={agentsQuery.error} />
      </>
    );
  }
  const agents = agentsQuery.data;
  const agentGroup = {
    title: "서브 에이전트",
    description:
      "큰 일을 서브 에이전트에게 나눠 맡길지, 역할마다 어느 역할 파일(.claude/agents)을 따를지 정해요.",
    notice: agents.length === 0 && <NoAgents />,
    fields: makeAgentFields(agents),
  };
  // 두 묶음을 한 폼에 넣어 「저장」 한 번에 함께 저장한다
  return <SettingsGroupsForm groups={[modelGroup, agentGroup]} />;
}

function NoAgents() {
  return (
    <EmptyState
      compact
      title=".claude/agents 에 역할 파일이 아직 없어요."
      description="역할 파일을 넣으면 아래에서 고를 수 있어요."
    />
  );
}

const MODEL_FIELDS = [
  makeModelField(
    "CLAUDE_MODEL",
    "공통 모델",
    "Claude Code 기본 (기본)",
    "따로 정하지 않은 역할이 모두 이 모델을 써요.",
  ),
  makeModelField(
    "CLAUDE_WORK_MODEL",
    "일꾼",
    "공통 모델을 따름 (기본)",
    "이슈를 받아 코드를 고치고 PR 을 여는 역할이에요.",
  ),
  makeModelField(
    "CLAUDE_TEST_MODEL",
    "테스터",
    "공통 모델을 따름 (기본)",
    "일꾼이 고친 코드에 테스트를 더하고 돌려 보는 역할이에요.",
  ),
  makeModelField(
    "CLAUDE_REVIEW_MODEL",
    "리뷰어",
    "공통 모델을 따름 (기본)",
    "PR 을 읽고 고칠 점을 짚는 역할이에요.",
  ),
  makeModelField(
    "CLAUDE_WORKSPACE_MODEL",
    "대화로 작업",
    "공통 모델을 따름 (기본)",
    "「대화로 작업」 화면에서 사람과 대화하며 일하는 역할이에요.",
  ),
];

function makeModelField(
  name: string,
  label: string,
  emptyText: string,
  help: string,
): SettingField {
  return {
    name,
    label,
    kind: FieldKind.SELECT,
    options: [
      ["", emptyText],
      ...CLAUDE_MODELS.map((model): [string, string] => [
        model.value,
        `${model.name} — ${model.help}`,
      ]),
    ],
    help,
  };
}

// agents 는 저장소의 .claude/agents 폴더에 있는 역할 파일의 이름이다
function makeAgentFields(agents: string[]): SettingField[] {
  const hasAgents = agents.length > 0;
  const options: [string, string][] = [["", "역할 파일 없이 (기본)"]];
  for (const agent of agents) {
    options.push([agent, agent]);
  }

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
      label: "일꾼이 따를 역할 파일",
      kind: FieldKind.TEXT,
      placeholder: "예: code=lead fix=lead",
      help: (
        <>
          처음 고칠 때는 code=파일 이름, 리뷰·테스트 뒤 다시 고칠 때는 fix=파일 이름으로 적어요. 둘
          다 적을 때는 사이를 띄어요.
          {hasAgents && (
            <>
              {" "}
              쓸 수 있는 역할 파일: <span className="data">{agents.join(", ")}</span>
            </>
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
