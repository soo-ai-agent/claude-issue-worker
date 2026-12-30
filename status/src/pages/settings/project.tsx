// 「설정 › 대상 프로젝트」 화면. 일꾼이 일하는 브랜치와 병합 방식, 개발 방식을 정한다
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { TESTS_PATH } from "@/config/paths";
import { SettingsGroupsForm } from "@/features/settings/components/settings-form";
import { FieldKind, type SettingField } from "@/features/settings/types";
import { repositoryOptions } from "@/lib/github/repository";

export function SettingsProjectRoute() {
  const repositoryQuery = useQuery(repositoryOptions());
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
  const devGroup = {
    title: "일꾼이 일하는 순서",
    description: (
      <>
        검사 명령과 테스트 경로는 <Link to={`${TESTS_PATH}/settings`}>E2E 테스트 › 설정</Link>
        에서 정해요.
      </>
    ),
    fields: DEV_FIELDS,
  };
  // 두 묶음을 한 폼에 넣어 「저장」 한 번에 함께 저장한다
  return <SettingsGroupsForm groups={[branchGroup, devGroup]} />;
}

const DEV_FIELDS: SettingField[] = [
  {
    name: "CLAUDE_DEV_MODE",
    label: "개발 방식",
    kind: FieldKind.SELECT,
    options: [
      ["", "SDD — 명세 먼저 (기본)"],
      ["tdd", "TDD — 테스트 먼저"],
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
      defaultValue: defaultBranch,
    },
    {
      name: "CLAUDE_MERGE_METHOD",
      label: "병합 방식",
      kind: FieldKind.SELECT,
      options: [
        ["", "merge — 커밋을 그대로 합쳐요 (기본)"],
        ["squash", "squash — 커밋을 하나로 묶어 합쳐요"],
        ["rebase", "rebase — 커밋을 한 줄로 이어 붙여요"],
      ],
    },
  ];
}
