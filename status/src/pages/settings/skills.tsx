import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { SKILLS_REPO_PATH } from "@/config/paths";
import { RoleSkillsForm } from "@/features/skills/components/role-skills-form";
import { useReadSkillsConnection } from "@/features/skills/hooks/use-skills-connection";
import { mergeSkills, pickSkillsInGroups } from "@/features/skills/utils/shared-skills";
import { settingsFileOptions } from "@/lib/github/settings";
import { localSkillsOptions } from "@/lib/github/setup";
import styles from "@/features/skills/components/skills-card.module.css";

export function SettingsSkillsRoute() {
  const settingsQuery = useQuery(settingsFileOptions());
  const values = settingsQuery.data?.values ?? {};
  // undefined 를 넘기면 로컬 스킬을 아직 묻지 않는다
  const addDirs = settingsQuery.data === undefined ? undefined : (values.CLAUDE_ADD_DIRS ?? "");
  const localQuery = useQuery(localSkillsOptions(addDirs));
  const { repo, groups, repository, shared } = useReadSkillsConnection(values);
  const [isSharedReady, setIsSharedReady] = useState(false);

  if (settingsQuery.isLoadingError) {
    return <QueryErrorNotice error={settingsQuery.error} />;
  }
  if (settingsQuery.isPending || localQuery.isPending) {
    return <QueryLoading />;
  }
  if (localQuery.isLoadingError) {
    return <QueryErrorNotice error={localQuery.error} />;
  }
  const isFound = repository.status === "success" && repository.data !== null;
  const isUnreadable = repository.status === "success" && repository.data === null;
  const isSharedPending = isFound && shared.status === "pending";
  if (!isSharedReady) {
    if (repo !== "" && (repository.status === "pending" || isSharedPending)) {
      return <QueryLoading />;
    }
    // 실패한 조회를 다시 받으면 pending 으로 돌아가, 그때 폼을 떼면 고르던 스킬이 사라진다
    setIsSharedReady(true);
  }
  const sharedSkills = shared.status === "success" ? shared.data : [];
  const skills = mergeSkills(localQuery.data, pickSkillsInGroups(sharedSkills, groups));

  return (
    <Section
      title="역할별로 늘 읽을 스킬"
      description="여기서 고른 스킬은 그 역할이 일할 때마다 늘 읽어요."
    >
      <div className={styles.sources}>
        <ul className={styles.formHelp}>
          <li>
            <strong>로컬</strong> 이 저장소에 든 스킬이에요.
          </li>
          <li>
            <strong>공유</strong> 연결한 스킬 저장소의 스킬이에요. 이름이 같으면 로컬을 써요.
          </li>
        </ul>
        <p className={styles.description}>
          <Link to={SKILLS_REPO_PATH}>공유 스킬 저장소 관리 →</Link>
        </p>
        {repository.status === "error" && <QueryErrorNotice error={repository.error} />}
        {isUnreadable && (
          <p className={styles.warning} role="note">
            {repo} 저장소를 읽지 못해 공유 스킬을 보여 주지 못해요. 저장소 연결을 다시 확인해
            주세요.
          </p>
        )}
        {shared.status === "error" && <QueryErrorNotice error={shared.error} />}
      </div>
      {skills.length === 0 ? (
        <EmptyState
          title="아직 고를 스킬이 없어요."
          description="위 로컬이나 공유 스킬이 생기면 여기서 고를 수 있어요."
        />
      ) : (
        <RoleSkillsForm skills={skills} values={values} />
      )}
    </Section>
  );
}
