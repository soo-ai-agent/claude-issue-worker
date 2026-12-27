// 「스킬 고치기」 화면. 기본 브랜치의 SKILL.md 를 고쳐 PR 로 올린다
import { useQuery } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";
import { Link, useParams } from "react-router-dom";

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
import { useConnectedSkills } from "@/features/skills/hooks/use-connected-skills";
import { findSkill } from "@/features/skills/utils/shared-skills";
import { joinSkillText, splitSkillText } from "@/features/skills/utils/skill-text";
import { type SharedSkill, SkillAction } from "@/features/skills/types";

const MAX_HEAD_ROWS = 12;

export function SkillEditRoute() {
  const { group = "", name = "" } = useParams();
  const connected = useConnectedSkills();

  if (connected.status !== "success") {
    return <SkillsUnavailable view={connected} />;
  }
  const skill = findSkill(connected.skills, group, name);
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

function SkillEditor({ repo, defaultBranch, skill }: SkillEditorProps) {
  const filePath = `${skill.path}/SKILL.md`;
  const textQuery = useQuery(skillTextOptions(repo, defaultBranch, filePath));
  const saving = useChangeSharedSkill();
  // 마크다운 미리보기가 머리말을 큰 제목으로 그려서 본문과 따로 고친다. 고치기 전에는 undefined 다
  const [editedHead, setEditedHead] = useState<string>();
  const [editedBody, setEditedBody] = useState<string>();

  if (textQuery.isPending) {
    return <QueryLoading />;
  }
  if (textQuery.isLoadingError) {
    return <QueryErrorNotice error={textQuery.error} />;
  }
  const savedText = textQuery.data === null ? "" : textQuery.data.text;
  const saved = splitSkillText(savedText);
  const hasHead = saved.head !== "";
  const headLineCount = saved.head.split("\n").length;
  const head = editedHead ?? saved.head;
  const body = editedBody ?? saved.body;
  const newText = joinSkillText(head, body);
  const isChanged = newText !== savedText;

  function openPull(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    saving.mutate({
      repo,
      action: SkillAction.UPDATE,
      group: skill.group,
      name: skill.name,
      files: [{ path: filePath, text: newText }],
    });
  }

  return (
    <form className={styles.card} onSubmit={openPull}>
      <h3>{skill.name} 고치기</h3>
      {hasHead && (
        <label className={styles.field}>
          머리말
          <span className={styles.description}>
            스킬 이름(name)과 언제 쓰는지(description)예요. 맨 위와 맨 아래의 --- 줄은 그대로
            두세요.
          </span>
          <textarea
            className={skillStyles.frontmatter}
            rows={Math.min(headLineCount, MAX_HEAD_ROWS)}
            spellCheck={false}
            value={head}
            onChange={(event) => setEditedHead(event.target.value)}
          />
        </label>
      )}
      <MarkdownEditor
        label={hasHead ? "SKILL.md 본문" : "SKILL.md"}
        value={body}
        onChange={setEditedBody}
        preview="live"
        height={560}
      />
      <div className={`${styles.row} ${skillStyles.formActions}`}>
        <Link className="button" to={getSkillPath(skill.group, skill.name)}>
          {saving.isSuccess ? "상세로 돌아가기" : "취소"}
        </Link>
        <Button
          type="submit"
          data-variant="primary"
          disabled={!isChanged || saving.isPending || saving.isSuccess}
        >
          PR 올리기
        </Button>
      </div>
      <SkillPullLink saving={saving} />
    </form>
  );
}
