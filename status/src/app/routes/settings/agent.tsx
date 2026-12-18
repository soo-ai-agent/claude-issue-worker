import type { UseQueryResult } from "@tanstack/react-query";
import type { JSX } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { SettingsForm } from "@/features/settings/components/settings-form";
import { useGetAgents } from "@/features/settings/hooks/use-get-agents";
import { FieldKind, type SettingField } from "@/features/settings/types/setting-field";

const MODELS: readonly (readonly [string, string])[] = [
  ["opus", "Opus"],
  ["sonnet", "Sonnet"],
  ["haiku", "Haiku"],
];

function modelField(name: string, label: string, emptyText: string): SettingField {
  return { name: name, label: label, kind: FieldKind.SELECT, options: [["", emptyText], ...MODELS] };
}

const MODEL_FIELDS: readonly SettingField[] = [
  modelField("CLAUDE_MODEL", "공통 모델", "Claude Code 기본"),
  modelField("CLAUDE_WORK_MODEL", "일꾼", "공통 모델을 따름"),
  modelField("CLAUDE_TEST_MODEL", "테스터", "공통 모델을 따름"),
  modelField("CLAUDE_REVIEW_MODEL", "리뷰어", "공통 모델을 따름"),
  modelField("CLAUDE_WORKSPACE_MODEL", "작업 공간", "공통 모델을 따름"),
];

function agentFields(agents: readonly string[]): SettingField[] {
  const options: (readonly [string, string])[] = [["", "역할 없이"], ...agents.map((agent: string) => [agent, agent] as const)];
  return [
    {
      name: "CLAUDE_SUBAGENTS",
      label: "서브 에이전트 부르기",
      kind: FieldKind.CHECKBOX,
      checkedValue: "on",
      uncheckedValue: "",
      help: "켜면 일꾼, 테스터, 작업 공간이 .claude/agents 의 에이전트에게 일을 나눠 맡겨요.",
    },
    {
      name: "CLAUDE_NODE_AGENTS",
      label: "일꾼 역할 (노드=역할)",
      kind: FieldKind.TEXT,
      placeholder: "code=lead fix=lead",
      help: agents.length === 0 ? ".claude/agents 에 역할 파일이 없어요." : `쓸 수 있는 역할: ${agents.join(", ")}`,
    },
    { name: "CLAUDE_TEST_AGENT", label: "테스터 역할", kind: FieldKind.SELECT, options: options },
    { name: "CLAUDE_REVIEW_AGENT", label: "리뷰어 역할", kind: FieldKind.SELECT, options: options },
  ];
}

export function SettingsAgentRoute(): JSX.Element {
  const agentsQuery: UseQueryResult<readonly string[], Error> = useGetAgents();
  return (
    <>
      <SettingsForm title="모델" fields={MODEL_FIELDS} />
      {agentsQuery.isPending ? <QueryLoading /> : null}
      {agentsQuery.isLoadingError ? <QueryErrorNotice error={agentsQuery.error} /> : null}
      {agentsQuery.isSuccess ? <SettingsForm title="서브·팀 에이전트" fields={agentFields(agentsQuery.data)} /> : null}
    </>
  );
}
