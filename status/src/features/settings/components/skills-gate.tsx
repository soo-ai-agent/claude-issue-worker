import type { JSX, ReactNode } from "react";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { SKILLS_REPO_PATH } from "@/config/dashboard";
import type { ConnectedSkills, SkillsOutlet } from "@/features/settings/types/skills-outlet";

function NotConnected({ message }: { message: string }): JSX.Element {
  return (
    <EmptyState
      title="공유 스킬 저장소가 필요해요."
      description={message}
      action={<Link className="button" data-variant="primary" to={SKILLS_REPO_PATH}>저장소 연결하러 가기</Link>}
    />
  );
}

/** 공유 스킬 저장소를 읽은 뒤에만 children 을 그립니다. 연결하지 않았으면 저장소 화면으로 안내합니다. */
export function SkillsGate(
  { outlet, children }: { outlet: SkillsOutlet; children: (connected: ConnectedSkills) => ReactNode },
): ReactNode {
  const { repo, readRef, repositoryQuery, sharedQuery } = outlet.source;
  if (repo === "") {
    return <NotConnected message="아직 공유 스킬 저장소를 연결하지 않았어요. 저장소를 연결하면 스킬을 보고 고칠 수 있어요." />;
  }
  if (repositoryQuery.isPending) {
    return <QueryLoading />;
  }
  if (repositoryQuery.isLoadingError) {
    return <QueryErrorNotice error={repositoryQuery.error} />;
  }
  if (repositoryQuery.data === null) {
    return <NotConnected message={`${repo} 저장소를 읽지 못했어요. 연결을 다시 확인해 주세요.`} />;
  }
  if (sharedQuery.isPending) {
    return <QueryLoading />;
  }
  if (sharedQuery.isLoadingError) {
    return <QueryErrorNotice error={sharedQuery.error} />;
  }
  const { repository } = repositoryQuery.data;
  return children({
    values: outlet.values,
    repo: repo,
    readRef: readRef,
    defaultBranch: repository.default_branch,
    canWrite: repository.permissions?.push === true,
    skills: sharedQuery.data,
  });
}
