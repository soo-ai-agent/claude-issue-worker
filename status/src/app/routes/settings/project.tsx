import type { UseQueryResult } from "@tanstack/react-query";
import type { JSX } from "react";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { TESTS_PATH } from "@/config/dashboard";
import { SettingsForm } from "@/features/settings/components/settings-form";
import { useGetRepository } from "@/features/settings/hooks/use-get-repository";
import { FieldKind, type SettingField } from "@/features/settings/types/setting-field";
import type { Repository } from "@/types/github";

function branchFields(defaultBranch: string): SettingField[] {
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
      help: "PR 을 병합할 때 커밋 기록을 어떻게 남길지 정해요.",
    },
    {
      name: "CLAUDE_MERGE_TO_DEFAULT",
      label: "배포 브랜치로 가는 PR 도 자동 병합",
      kind: FieldKind.CHECKBOX,
      checkedValue: "true",
      uncheckedValue: "",
      help: <>켜면 <span className="data">{defaultBranch}</span> 로 가는 PR 도 병합 관문을 모두 지나면 봇이 병합해요. 끄면 사람이 병합해요.</>,
      defaultValue: "꺼짐",
    },
  ];
}

const DEV_FIELDS: readonly SettingField[] = [
  {
    name: "CLAUDE_DEV_MODE",
    label: "개발 방식",
    kind: FieldKind.SELECT,
    options: [["", "SDD — 명세 먼저 (기본)"], ["tdd", "TDD — 테스트 먼저"]],
    help: "요구가 자주 바뀌고 화면 위주면 SDD, 입력과 결과가 분명한 로직이 많으면 TDD 를 골라요. TDD 에서 테스터가 없으면 일꾼이 실패하는 테스트부터 써요.",
  },
];

export function SettingsProjectRoute(): JSX.Element {
  const repositoryQuery: UseQueryResult<Repository, Error> = useGetRepository();
  if (repositoryQuery.isPending) {
    return <QueryLoading />;
  }
  if (repositoryQuery.isLoadingError) {
    return <QueryErrorNotice error={repositoryQuery.error} />;
  }
  const repository: Repository = repositoryQuery.data;
  return (
    <>
      <SettingsForm
        title="브랜치와 병합"
        description={<><span className="data">{repository.full_name}</span> 저장소에서 일꾼이 어느 브랜치로 일하고 어떻게 합칠지 정해요.</>}
        fields={branchFields(repository.default_branch)}
      />
      <SettingsForm
        title="일꾼이 일하는 순서"
        description={<>일꾼이 명세와 테스트 중 무엇부터 쓸지 정해요. 검사 명령과 테스트 경로는 <Link to={`${TESTS_PATH}/settings`}>E2E 테스트 › 설정</Link>에서 정해요.</>}
        fields={DEV_FIELDS}
      />
    </>
  );
}
