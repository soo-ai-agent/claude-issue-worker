import type { TextFile } from "@/lib/github/contents";
import { type UseMutationResult, type UseQueryResult } from "@tanstack/react-query";
import { useState, type JSX } from "react";
import { Link, useParams, type Params } from "react-router";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon, IconName } from "@/components/ui/icon";
import { MarkdownFile } from "@/components/ui/markdown-file";
import { Section } from "@/components/ui/section";
import { getSkillPath, SKILLS_LIST_PATH, TOKEN_PATH } from "@/config/paths";
import styles from "@/features/skills/components/skill-detail.module.css";
import documentStyles from "@/features/skills/components/skill-document.module.css";
import { SkillNotFound } from "@/features/skills/components/skill-not-found";
import { SkillPullLink } from "@/features/skills/components/skill-pull-link";
import cardStyles from "@/features/skills/components/skills-card.module.css";
import { SkillsUnavailable } from "@/features/skills/components/skills-unavailable";
import { useChangeSharedSkill } from "@/features/skills/hooks/use-change-shared-skill";
import { useConnectedSkills, type ConnectedSkills } from "@/features/skills/hooks/use-connected-skills";
import { useSkillsConnection, type SkillsConnection } from "@/features/skills/hooks/use-skills-connection";
import { findSkill } from "@/features/skills/utils/shared-skills";
import { findPartsUsingSkill, makeDeleteChange } from "@/features/skills/utils/skill-settings";
import type { SharedSkill } from "@/features/skills/types/shared-skill";
import type { SkillChange } from "@/features/skills/types/skill-change";
import type { SkillsUnavailableView } from "@/features/skills/types/skills-unavailable-view";
import baseStyles from "@/components/ui/base.module.css";
import { ButtonLink } from "@/components/ui/button-link";
import { useGetSkillText } from "@/features/skills/hooks/use-get-skill-text";

export function SkillDetailRoute(): JSX.Element {
  const { group = "", name = "" }: Readonly<Params<string>> = useParams();
  const connected: SkillsUnavailableView | ConnectedSkills = useConnectedSkills();

  if (connected.status !== "success") {
    return <SkillsUnavailable view={connected} />;
  }
  const { repo, readRef, canWrite, skills }: ConnectedSkills = connected;
  const skill: SharedSkill | undefined = findSkill(skills, group, name);
  if (skill === undefined) {
    return <SkillNotFound />;
  }
  const editPath: string | undefined = canWrite ? getSkillPath(skill.group, skill.name, "edit") : undefined;

  return (
    <>
      <div className={styles.titleRow}>
        <Link className={styles.back} to={SKILLS_LIST_PATH} aria-label="스킬 목록으로">
          <Icon name={IconName.ARROW_LEFT} />
        </Link>
        <h2>{skill.name}</h2>
        <span className={styles.group}>
          그룹 <code className={baseStyles.data}>{skill.group}</code>
        </span>
      </div>
      {editPath === undefined ? (
        <p className={styles.note}>
          읽기 전용 토큰이라 고치거나 지울 수 없어요. <Link to={TOKEN_PATH}>토큰 바꾸기</Link>
        </p>
      ) : (
        <div className={styles.actions}>
          <ButtonLink to={editPath}>고치기</ButtonLink>
          <DeleteButton key={skill.path} repo={repo} skill={skill} />
          <span className={styles.note}>고치거나 지우면 PR 로 올라가요.</span>
        </div>
      )}
      <div className={styles.documents}>
        <Section title="SKILL.md" description="Claude 가 읽고 따르는 규칙이에요.">
          <div className={documentStyles.body}>
            <SkillFile repo={repo} readRef={readRef} folder={skill.path} fileName="SKILL.md" editPath={editPath} />
          </div>
        </Section>
        <Section title="PURPOSE.md" description="사람이 읽는 근거예요.">
          <div className={documentStyles.body}>
            <SkillFile repo={repo} readRef={readRef} folder={skill.path} fileName="PURPOSE.md" editPath={editPath} />
          </div>
        </Section>
      </div>
    </>
  );
}

function DeleteButton({ repo, skill }: { repo: string; skill: SharedSkill }): JSX.Element {
  const { values }: SkillsConnection = useSkillsConnection();
  const saving: UseMutationResult<string, Error, SkillChange> = useChangeSharedSkill();
  const [isConfirming, setIsConfirming] = useState<boolean>(false);
  const usingParts: string[] = findPartsUsingSkill(values, skill.name);

  function closeConfirm(): void {
    setIsConfirming(false);
  }

  function openPull(): void {
    saving.mutate(makeDeleteChange(repo, skill), { onSettled: closeConfirm });
  }

  return (
    <>
      <Button data-variant="danger" disabled={saving.isPending || saving.isSuccess} onClick={(): void => setIsConfirming(true)}>
        지우기
      </Button>
      <SkillPullLink saving={saving} />
      {isConfirming ? (
        <ConfirmDialog title={`${skill.name} 스킬을 지울까요?`} confirmLabel="지우기 PR 올리기" isPending={saving.isPending} onClose={closeConfirm} onConfirm={openPull}>
          <p>{skill.path} 폴더의 파일을 지우는 PR 을 올려요. 병합하고 버전을 올리기 전까지는 그대로 써요.</p>
          {usingParts.length > 0 ? <p className={cardStyles.warn}>늘 읽는 곳: {usingParts.join(", ")}. 설정 › 스킬에서도 빼 주세요.</p> : <></>}
        </ConfirmDialog>
      ) : (
        <></>
      )}
    </>
  );
}

interface SkillFileProps {
  repo: string;
  readRef: string;
  folder: string;
  fileName: string;
  editPath: string | undefined;
}

function SkillFile({ repo, readRef, folder, fileName, editPath }: SkillFileProps): JSX.Element {
  const textQuery: UseQueryResult<TextFile | null, Error> = useGetSkillText(repo, readRef, `${folder}/${fileName}`);
  if (textQuery.isPending) {
    return <QueryLoading />;
  }
  if (textQuery.isLoadingError) {
    return <QueryErrorNotice error={textQuery.error} />;
  }
  const file: TextFile | null = textQuery.data;
  if (file !== null && file.text.trim() !== "") {
    return <MarkdownFile text={file.text} />;
  }
  const title: string = file === null ? `${fileName} 파일이 없어요.` : `${fileName} 파일이 비어 있어요.`;
  if (editPath === undefined) {
    return <EmptyState compact title={title} description="스킬 저장소에서 이 파일을 채우면 여기에 보여요." />;
  }
  return <EmptyState compact title={title} action={<ButtonLink to={editPath}>고치기</ButtonLink>} />;
}
