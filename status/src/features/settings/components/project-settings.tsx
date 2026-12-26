import type { JSX } from "react";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { TESTS_PATH } from "@/config/paths";
import { SettingsForm } from "@/features/settings/components/settings-form";
import { type ProjectSettingsView, useProjectSettings } from "@/features/settings/hooks/use-project-settings";
import { FieldKind } from "@/features/settings/types/field-kind";
import type { SettingField } from "@/features/settings/types/setting-field";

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
    help: "화면 위주면 SDD, 입력과 결과가 분명한 로직이 많으면 TDD 가 맞아요.",
  },
];

/** 「대상 프로젝트」 설정입니다. 일꾼이 쓰는 브랜치와 병합 방식, 개발 방식을 고칩니다. */
export function ProjectSettings(): JSX.Element {
  const view: ProjectSettingsView = useProjectSettings();
  if (view.status === "pending") {
    return <QueryLoading />;
  }
  if (view.status === "error") {
    return <QueryErrorNotice error={view.error} />;
  }
  return (
    <>
      <SettingsForm title="브랜치와 병합" fields={branchFields(view.defaultBranch)} />
      <SettingsForm
        title="일꾼이 일하는 순서"
        description={<>검사 명령과 테스트 경로는 <Link to={`${TESTS_PATH}/settings`}>E2E 테스트 › 설정</Link>에서 정해요.</>}
        fields={DEV_FIELDS}
      />
    </>
  );
}
