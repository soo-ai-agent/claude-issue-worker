import type { JSX } from "react";
import type { Repository } from "@/types/github/repository";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { SettingsGroupsForm } from "@/features/settings/components/settings-form";
import { FieldKind } from "@/features/settings/types/field-kind";
import type { SettingField } from "@/features/settings/types/setting-field";
import { repositoryOptions } from "@/lib/github/repository";

export function SettingsProjectRoute(): JSX.Element {
  const repositoryQuery: UseQueryResult<Repository, Error> = useQuery(repositoryOptions());
  if (repositoryQuery.isPending) {
    return <QueryLoading />;
  }
  if (repositoryQuery.isLoadingError) {
    return <QueryErrorNotice error={repositoryQuery.error} />;
  }
  const branchGroup = {
    title: "브랜치와 병합",
    fields: makeBranchFields(repositoryQuery.data.default_branch),
  };
  const devGroup = { title: "일꾼이 일하는 순서", fields: DEV_FIELDS };
  return <SettingsGroupsForm groups={[branchGroup, devGroup]} />;
}

const DEV_FIELDS: SettingField[] = [
  {
    name: "CLAUDE_DEV_MODE",
    label: "개발 방식",
    kind: FieldKind.SELECT,
    options: [
      { value: "", label: "SDD — 명세 먼저 (기본)" },
      { value: "tdd", label: "TDD — 테스트 먼저" },
    ],
    help: "화면 위주면 SDD, 입력과 결과가 분명한 로직이 많으면 TDD 가 맞아요.",
  },
];

function makeBranchFields(defaultBranch: string): SettingField[] {
  return [
    {
      name: "CLAUDE_BASE_BRANCH",
      label: "개발 브랜치",
      kind: FieldKind.TEXT,
      help: "일꾼이 이 브랜치에서 일을 시작하고, 끝나면 이 브랜치로 PR 을 열어요.",
      engineDefaultText: defaultBranch,
    },
    {
      name: "CLAUDE_MERGE_METHOD",
      label: "병합 방식",
      kind: FieldKind.SELECT,
      options: [
        { value: "", label: "merge — 커밋을 그대로 합쳐요 (기본)" },
        { value: "squash", label: "squash — 커밋을 하나로 묶어 합쳐요" },
        { value: "rebase", label: "rebase — 커밋을 한 줄로 이어 붙여요" },
      ],
    },
  ];
}
