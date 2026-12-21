import type { UseQueryResult } from "@tanstack/react-query";
import type { JSX } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { SettingsForm } from "@/features/settings/components/settings-form";
import { useGetAgents } from "@/features/settings/hooks/use-get-agents";
import { FieldKind, type SettingField } from "@/features/settings/types/setting-field";

// 모델마다 무엇이 다른지 이름 옆에 짧게 적는다
const MODELS: readonly (readonly [string, string])[] = [
  ["opus", "Opus — 가장 꼼꼼해요 (느리고 비싸요)"],
  ["sonnet", "Sonnet — 품질과 속도가 고르게 좋아요"],
  ["haiku", "Haiku — 빠르고 싸요 (쉬운 일에 맞아요)"],
];

function modelField(name: string, label: string, emptyText: string, help: string): SettingField {
  return { name: name, label: label, kind: FieldKind.SELECT, options: [["", emptyText], ...MODELS], help: help };
}

const MODEL_DESCRIPTION: string = "역할마다 어떤 Claude 모델로 일할지 골라요.";

const MODEL_FIELDS: readonly SettingField[] = [
  modelField("CLAUDE_MODEL", "공통 모델", "Claude Code 기본 (기본)", "따로 정하지 않은 역할이 모두 이 모델을 써요."),
  modelField("CLAUDE_WORK_MODEL", "일꾼", "공통 모델을 따름 (기본)", "이슈를 받아 코드를 고치고 PR 을 여는 역할이에요."),
  modelField("CLAUDE_TEST_MODEL", "테스터", "공통 모델을 따름 (기본)", "일꾼이 고친 코드에 테스트를 더하고 돌려 보는 역할이에요."),
  modelField("CLAUDE_REVIEW_MODEL", "리뷰어", "공통 모델을 따름 (기본)", "PR 을 읽고 고칠 점을 짚는 역할이에요."),
  modelField("CLAUDE_WORKSPACE_MODEL", "대화로 작업", "공통 모델을 따름 (기본)", "「대화로 작업」 화면에서 사람과 대화하며 일하는 역할이에요."),
];

const AGENT_DESCRIPTION: string = "큰 일을 저장소의 .claude/agents 폴더에 정의한 역할(서브 에이전트)에게 나눠 맡길지 정해요.";

// 역할 파일이 하나도 없을 때 칸 위에 두는 안내. 아래 역할 칸이 왜 잠겼는지 알린다
const NO_AGENTS: JSX.Element = (
  <EmptyState
    compact
    title=".claude/agents 에 역할 파일이 아직 없어요."
    description="역할 파일을 넣으면 테스터와 리뷰어 역할을 고를 수 있어요. 서브 에이전트를 쓰지 않으면 그대로 두면 돼요."
  />
);

function agentFields(agents: readonly string[]): SettingField[] {
  const options: (readonly [string, string])[] = [["", "역할 없이 (기본)"], ...agents.map((agent: string) => [agent, agent] as const)];
  // 역할 파일이 없으면 고를 것이 「역할 없이」 하나뿐이라 칸을 잠근다
  const hasAgents: boolean = agents.length > 0;
  return [
    {
      name: "CLAUDE_SUBAGENTS",
      label: "서브 에이전트 부르기",
      kind: FieldKind.CHECKBOX,
      checkedValue: "on",
      uncheckedValue: "",
      help: "켜면 일꾼, 테스터, 「대화로 작업」이 .claude/agents 의 에이전트에게 일을 나눠 맡겨요. 끄면 혼자 다 해요.",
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
      // 역할 파일이 없을 때의 까닭은 칸 위 안내(NO_AGENTS)가 한 번만 말한다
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

export function SettingsAgentRoute(): JSX.Element {
  const agentsQuery: UseQueryResult<readonly string[], Error> = useGetAgents();
  return (
    <>
      <SettingsForm title="모델" description={MODEL_DESCRIPTION} fields={MODEL_FIELDS} />
      {agentsQuery.isPending ? <QueryLoading /> : null}
      {agentsQuery.isLoadingError ? <QueryErrorNotice error={agentsQuery.error} /> : null}
      {agentsQuery.isSuccess
        ? (
          <SettingsForm
            title="서브 에이전트"
            description={AGENT_DESCRIPTION}
            notice={agentsQuery.data.length === 0 ? NO_AGENTS : undefined}
            fields={agentFields(agentsQuery.data)}
          />
        )
        : null}
    </>
  );
}
