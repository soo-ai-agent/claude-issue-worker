import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";

import { SubMenu } from "@/components/layouts/sub-menu";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { REQUIRED_SKILLS } from "@/config/claude";
import { getSkillSettingsPath, NEW_SKILL_PATH, SKILLS_REPO_PATH } from "@/config/paths";
import { PartSkillsForm } from "@/features/skills/components/part-skills-form";
import { useReadSkillsConnection } from "@/features/skills/hooks/use-skills-connection";
import { AgentPart } from "@/features/skills/types";
import { mergeSkills, pickSkillsInGroups } from "@/features/skills/utils/shared-skills";
import { AGENT_PARTS, getChosenNames } from "@/features/skills/utils/skill-settings";
import { settingsFileOptions } from "@/lib/github/settings";
import { localSkillsOptions } from "@/lib/github/setup";
import styles from "@/features/skills/components/skills-card.module.css";

const AGENT_PART_LIST = Object.values(AgentPart);

export function SettingsSkillsRoute() {
  const [searchParams] = useSearchParams();
  const part = AGENT_PART_LIST.find((name) => name === searchParams.get("part"));
  const settingsQuery = useQuery(settingsFileOptions());
  const values = settingsQuery.data?.values ?? {};
  // undefined 를 넘기면 로컬 스킬을 아직 묻지 않는다
  const addDirs = settingsQuery.data === undefined ? undefined : (values.CLAUDE_ADD_DIRS ?? "");
  const localQuery = useQuery(localSkillsOptions(addDirs));
  const { repo, groups, repository, shared } = useReadSkillsConnection(values);
  const [isSharedReady, setIsSharedReady] = useState(false);

  if (part === undefined) {
    return <Navigate to={getSkillSettingsPath(AgentPart.ISSUE)} replace />;
  }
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
  const allSkills = mergeSkills(localQuery.data, pickSkillsInGroups(sharedSkills, groups));
  const skills = allSkills.filter((skill) => !REQUIRED_SKILLS.includes(skill.name));

  const tabs = AGENT_PART_LIST.map((tabPart) => {
    const { name, setting } = AGENT_PARTS[tabPart];
    const count = getChosenNames(values[setting]).length;
    return {
      to: `?part=${tabPart}`,
      label: count === 0 ? name : `${name} ${count}`,
      isActive: () => tabPart === part,
    };
  });

  return (
    <>
      <SubMenu items={tabs} label="스킬을 고를 기능" level={2} />
      <Section
        title={`${AGENT_PARTS[part].name} · 늘 읽을 스킬`}
        description={AGENT_PARTS[part].when}
      >
        <div className={styles.sources}>
          <p className={styles.description}>
            로컬은 이 저장소의 스킬, 공유는 연결한 저장소의 스킬이에요. 이름이 같으면 로컬을 써요.
            원하는 스킬이 없으면 <Link to={NEW_SKILL_PATH}>새로 만들거나</Link>{" "}
            <Link to={SKILLS_REPO_PATH}>공유 스킬 저장소</Link>를 확인해 주세요.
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
            description="이 저장소의 .claude/skills 나 공유 스킬 저장소에 스킬이 생기면 여기서 골라요."
          />
        ) : (
          // key 가 없으면 앞 탭에서 고르다 만 스킬이 다음 탭에 남는다
          <PartSkillsForm key={part} part={part} skills={skills} values={values} />
        )}
      </Section>
    </>
  );
}
