// 스킬 하나를 보는 화면. SKILL.md 와 PURPOSE.md 를 보이고, 쓰기 권한이 있으면 고치거나 지울 수 있다
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon, IconName } from "@/components/ui/icon";
import { MarkdownFile } from "@/components/ui/markdown-file";
import { Section } from "@/components/ui/section";
import { getSkillPath, SKILLS_LIST_PATH, TOKEN_PATH } from "@/config/paths";
import { skillTextOptions } from "@/features/skills/api/shared-skills";
import styles from "@/features/skills/components/skill-detail.module.css";
import documentStyles from "@/features/skills/components/skill-document.module.css";
import { SkillNotFound } from "@/features/skills/components/skill-not-found";
import { SkillPullLink } from "@/features/skills/components/skill-pull-link";
import cardStyles from "@/features/skills/components/skills-card.module.css";
import { SkillsUnavailable } from "@/features/skills/components/skills-unavailable";
import { useChangeSharedSkill } from "@/features/skills/hooks/use-change-shared-skill";
import { useConnectedSkills } from "@/features/skills/hooks/use-connected-skills";
import { useSkillsConnection } from "@/features/skills/hooks/use-skills-connection";
import { findRolesUsingSkill, findSkill } from "@/features/skills/utils/shared-skills";
import { makeDeleteChange } from "@/features/skills/utils/skill-settings";
import type { SharedSkill } from "@/features/skills/types";

export function SkillDetailRoute() {
  const { group = "", name = "" } = useParams();
  const connected = useConnectedSkills();

  if (connected.status !== "success") {
    return <SkillsUnavailable view={connected} />;
  }
  const { repo, readRef, canWrite, skills } = connected;
  const skill = findSkill(skills, group, name);
  if (skill === undefined) {
    return <SkillNotFound />;
  }
  const editPath = canWrite ? getSkillPath(skill.group, skill.name, "edit") : undefined;

  return (
    <>
      <div className={styles.titleRow}>
        <Link className={styles.back} to={SKILLS_LIST_PATH} aria-label="스킬 목록으로">
          <Icon name={IconName.ARROW_LEFT} />
        </Link>
        <h2>{skill.name}</h2>
        <span className={styles.group}>
          그룹 <code className="data">{skill.group}</code>
        </span>
      </div>
      {editPath === undefined ? (
        <p className={styles.note}>
          읽기 전용 토큰이라 고치거나 지울 수 없어요. <Link to={TOKEN_PATH}>토큰 바꾸기</Link>
        </p>
      ) : (
        <div className={styles.actions}>
          <Link className="button" to={editPath}>
            고치기
          </Link>
          <DeleteButton key={skill.path} repo={repo} skill={skill} />
          <span className={styles.note}>고치거나 지우면 PR 로 올라가요.</span>
        </div>
      )}
      <div className={styles.documents}>
        <Section title="SKILL.md" description="Claude 가 읽고 따르는 규칙이에요.">
          <div className={documentStyles.body}>
            <SkillFile
              repo={repo}
              readRef={readRef}
              folder={skill.path}
              fileName="SKILL.md"
              editPath={editPath}
            />
          </div>
        </Section>
        <Section title="PURPOSE.md" description="사람이 읽는 근거예요.">
          <div className={documentStyles.body}>
            <SkillFile
              repo={repo}
              readRef={readRef}
              folder={skill.path}
              fileName="PURPOSE.md"
              editPath={editPath}
            />
          </div>
        </Section>
      </div>
    </>
  );
}

// 바로 지우지 않고, 스킬 폴더의 파일을 지우는 PR 을 올린다
function DeleteButton({ repo, skill }: { repo: string; skill: SharedSkill }) {
  const { values } = useSkillsConnection();
  const saving = useChangeSharedSkill();
  const [isConfirming, setIsConfirming] = useState(false);
  const usingRoles = findRolesUsingSkill(values, skill.name);

  function closeConfirm() {
    setIsConfirming(false);
  }

  function openPull() {
    saving.mutate(makeDeleteChange(repo, skill), { onSettled: closeConfirm });
  }

  return (
    <>
      <Button
        data-variant="danger"
        disabled={saving.isPending || saving.isSuccess}
        onClick={() => setIsConfirming(true)}
      >
        지우기
      </Button>
      <SkillPullLink saving={saving} />
      {isConfirming && (
        <ConfirmDialog
          title={`${skill.name} 스킬을 지울까요?`}
          confirmLabel="지우기 PR 올리기"
          isPending={saving.isPending}
          onClose={closeConfirm}
          onConfirm={openPull}
        >
          <p>
            {skill.path} 폴더의 파일을 지우는 PR 을 올려요. 병합하고 버전을 올리기 전까지는 그대로
            써요.
          </p>
          {usingRoles.length > 0 && (
            <p className={cardStyles.warn}>
              {usingRoles.join(", ")}에게 늘 싣는 스킬이에요. 설정 › 스킬에서도 빼 주세요.
            </p>
          )}
        </ConfirmDialog>
      )}
    </>
  );
}

interface SkillFileProps {
  repo: string;
  readRef: string;
  folder: string;
  fileName: string;
  // 고칠 권한이 없으면 undefined 다
  editPath: string | undefined;
}

function SkillFile({ repo, readRef, folder, fileName, editPath }: SkillFileProps) {
  const textQuery = useQuery(skillTextOptions(repo, readRef, `${folder}/${fileName}`));
  if (textQuery.isPending) {
    return <QueryLoading />;
  }
  if (textQuery.isLoadingError) {
    return <QueryErrorNotice error={textQuery.error} />;
  }
  const file = textQuery.data;
  if (file !== null && file.text.trim() !== "") {
    return <MarkdownFile text={file.text} />;
  }
  const title = file === null ? `${fileName} 파일이 없어요.` : `${fileName} 파일이 비어 있어요.`;
  if (editPath === undefined) {
    return (
      <EmptyState
        compact
        title={title}
        description="스킬 저장소에서 이 파일을 채우면 여기에 보여요."
      />
    );
  }
  return (
    <EmptyState
      compact
      title={title}
      action={
        <Link className="button" to={editPath}>
          고치기
        </Link>
      }
    />
  );
}
