import type { UseQueryResult } from "@tanstack/react-query";
import type { JSX } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { SettingsForm } from "@/features/settings/components/settings-form";
import { useGetRepository } from "@/features/settings/hooks/use-get-repository";
import { FieldKind, type SettingField } from "@/features/settings/types/setting-field";
import type { Repository } from "@/types/github";

function projectFields(defaultBranch: string): SettingField[] {
  return [
    {
      name: "CLAUDE_BASE_BRANCH",
      label: "개발 브랜치",
      kind: FieldKind.TEXT,
      placeholder: "develop",
      help: `일꾼이 여기서 시작해 여기로 PR 을 열어요. 비우면 배포 브랜치(${defaultBranch})를 써요.`,
    },
    {
      name: "CLAUDE_TEST_COMMAND",
      label: "검사 명령",
      kind: FieldKind.TEXT,
      placeholder: "npm ci && npx tsc --noEmit && npm test",
      help: "테스터가 끝난 뒤 저장소 맨 위에서 돌려요. 종료 코드가 0 이어야 통과예요. 테스터를 쓰면 꼭 적어야 해요. 비우면 테스터가 PR 에 알리고 멈춰요.",
    },
    {
      name: "CLAUDE_TEST_PATHS",
      label: "테스트 경로",
      kind: FieldKind.TEXT,
      placeholder: "tests/* *.test.ts",
      help: "테스터가 고칠 수 있는 파일 경로예요. 테스터를 쓰면 꼭 적어야 해요. 비우면 테스터가 PR 에 알리고 멈춰요.",
    },
    {
      name: "CLAUDE_DEV_MODE",
      label: "개발 방식",
      kind: FieldKind.SELECT,
      options: [["", "SDD — 명세 먼저 (기본)"], ["tdd", "TDD — 테스트 먼저"]],
      help: "요구가 자주 바뀌고 화면 위주면 SDD, 입력과 결과가 분명한 로직이 많으면 TDD 를 골라요. TDD 에서 테스터가 없으면 일꾼이 실패하는 테스트부터 써요.",
    },
    {
      name: "CLAUDE_MERGE_METHOD",
      label: "병합 방식",
      kind: FieldKind.SELECT,
      options: [["", "merge (기본)"], ["squash", "squash"], ["rebase", "rebase"]],
    },
    {
      name: "CLAUDE_MERGE_TO_DEFAULT",
      label: "배포 브랜치로도 자동 병합",
      kind: FieldKind.CHECKBOX,
      checkedValue: "true",
      uncheckedValue: "",
      help: `켜면 ${defaultBranch} 로 가는 PR 도 병합 관문을 모두 지나면 봇이 병합해요.`,
    },
  ];
}

export function SettingsProjectRoute(): JSX.Element {
  const repositoryQuery: UseQueryResult<Repository, Error> = useGetRepository();
  if (repositoryQuery.isPending) {
    return <QueryLoading />;
  }
  if (repositoryQuery.isLoadingError) {
    return <QueryErrorNotice error={repositoryQuery.error} />;
  }
  return (
    <SettingsForm
      title={`${repositoryQuery.data.full_name} · 배포 브랜치 ${repositoryQuery.data.default_branch}`}
      fields={projectFields(repositoryQuery.data.default_branch)}
    />
  );
}
