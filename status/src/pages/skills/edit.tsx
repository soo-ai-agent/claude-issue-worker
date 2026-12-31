import { useQuery, type UseMutationResult, type UseQueryResult } from "@tanstack/react-query";
import { type FormEvent, useState, type ChangeEvent, type JSX } from "react";
import { Link, useParams, type Params } from "react-router";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { MarkdownEditor } from "@/components/ui/markdown";
import { getSkillPath, TOKEN_PATH } from "@/config/paths";
import { skillTextOptions } from "@/features/skills/api/shared-skills";
import { SkillNotFound } from "@/features/skills/components/skill-not-found";
import { SkillPullLink } from "@/features/skills/components/skill-pull-link";
import { SkillsUnavailable } from "@/features/skills/components/skills-unavailable";
import styles from "@/features/skills/components/skills-card.module.css";
import skillStyles from "@/features/skills/components/shared-skills.module.css";
import { useChangeSharedSkill } from "@/features/skills/hooks/use-change-shared-skill";
import { useConnectedSkills, type ConnectedSkills } from "@/features/skills/hooks/use-connected-skills";
import { findSkill } from "@/features/skills/utils/shared-skills";
import { joinSkillText, splitSkillText, type SkillTextParts } from "@/features/skills/utils/skill-text";
import type { SharedSkill } from "@/features/skills/types/shared-skill";
import { SkillAction } from "@/features/skills/types/skill-action";
import type { SkillChange } from "@/features/skills/types/skill-change";
import type { SkillsUnavailableView } from "@/features/skills/types/skills-unavailable-view";
import type { TextFile } from "@/lib/github/contents";

const MAX_HEAD_ROWS: number = 12;

export function SkillEditRoute(): JSX.Element {
  const { group = "", name = "" }: Readonly<Params<string>> = useParams();
  const connected: SkillsUnavailableView | ConnectedSkills = useConnectedSkills();

  if (connected.status !== "success") {
    return <SkillsUnavailable view={connected} />;
  }
  const skill: SharedSkill | undefined = findSkill(connected.skills, group, name);
  if (skill === undefined) {
    return <SkillNotFound />;
  }
  if (!connected.canWrite) {
    return (
      <EmptyState
        title="지금 토큰으로는 스킬을 고칠 수 없어요."
        description="스킬 저장소에 쓰기 권한이 있는 토큰으로 바꾸면 고칠 수 있어요."
        action={
          <Link className="button" to={TOKEN_PATH}>
            토큰 바꾸기
          </Link>
        }
      />
    );
  }
  return (
    <SkillEditor
      // 다른 스킬로 옮겨 가면 적던 글을 버리고 새로 시작한다
      key={skill.path}
      repo={connected.repo}
      defaultBranch={connected.defaultBranch}
      skill={skill}
    />
  );
}

interface SkillEditorProps {
  repo: string;
  defaultBranch: string;
  skill: SharedSkill;
}

function SkillEditor({ repo, defaultBranch, skill }: SkillEditorProps): JSX.Element {
  const filePath: string = `${skill.path}/SKILL.md`;
  const textQuery: UseQueryResult<TextFile | null, Error> = useQuery(skillTextOptions(repo, defaultBranch, filePath));
  const saving: UseMutationResult<string, Error, SkillChange> = useChangeSharedSkill();
  // 고치는 사이 다시 받은 파일로 바뀌면 남의 변경을 모르고 덮으므로, 고치기 시작한 파일을 든다
  const [startFile, setStartFile] = useState<TextFile>();
  // 마크다운 미리보기가 머리말을 큰 제목으로 그려서 본문과 따로 고친다
  const [editedHead, setEditedHead] = useState<string>();
  const [editedBody, setEditedBody] = useState<string>();

  if (textQuery.isPending) {
    return <QueryLoading />;
  }
  if (textQuery.isLoadingError) {
    return <QueryErrorNotice error={textQuery.error} />;
  }
  const skillPath: string = getSkillPath(skill.group, skill.name);
  const openedFile: TextFile | null = startFile ?? textQuery.data;
  if (openedFile === null) {
    return (
      <EmptyState
        title="기본 브랜치에는 없는 스킬이에요."
        description="지웠거나 이름을 바꾼 스킬이라 고칠 수 없어요. 지금 쓰는 버전에만 남아 있어요."
        action={
          <Link className="button" to={skillPath}>
            상세로 돌아가기
          </Link>
        }
      />
    );
  }
  const file: TextFile = openedFile;
  const saved: SkillTextParts = splitSkillText(file.text);
  const hasHead: boolean = saved.head !== "";
  const headLineCount: number = saved.head.split("\n").length;
  const head: string = editedHead ?? saved.head;
  const body: string = editedBody ?? saved.body;
  const newText: string = joinSkillText(head, body);
  const isChanged: boolean = newText !== file.text;

  function changeHead(text: string): void {
    setStartFile(file);
    setEditedHead(text);
  }

  function changeBody(text: string): void {
    setStartFile(file);
    setEditedBody(text);
  }

  function openPull(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    saving.mutate({
      repo,
      action: SkillAction.UPDATE,
      group: skill.group,
      name: skill.name,
      files: [{ path: filePath, text: newText, sha: file.sha }],
    });
  }

  return (
    <form className={styles.card} onSubmit={openPull}>
      <h3>{skill.name} 고치기</h3>
      {hasHead ? (
        <label className={styles.field}>
          머리말
          <span className={styles.description}>스킬 이름(name)과 언제 쓰는지(description)예요. 맨 위와 맨 아래의 --- 줄은 그대로 두세요.</span>
          <textarea
            className={skillStyles.frontmatter}
            rows={Math.min(headLineCount, MAX_HEAD_ROWS)}
            spellCheck={false}
            value={head}
            onChange={(event: ChangeEvent<HTMLTextAreaElement, HTMLTextAreaElement>): void => changeHead(event.target.value)}
          />
        </label>
      ) : (
        <></>
      )}
      <MarkdownEditor label={hasHead ? "SKILL.md 본문" : "SKILL.md"} value={body} onChange={changeBody} preview="live" height={560} />
      <div className={`${styles.row} ${skillStyles.formActions}`}>
        <Link className="button" to={skillPath}>
          {saving.isSuccess ? "상세로 돌아가기" : "취소"}
        </Link>
        <Button type="submit" data-variant="primary" disabled={!isChanged || saving.isPending || saving.isSuccess}>
          PR 올리기
        </Button>
      </div>
      <SkillPullLink saving={saving} />
    </form>
  );
}
