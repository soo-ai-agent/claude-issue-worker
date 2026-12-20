import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";
import { type FormEvent, type JSX, useState } from "react";
import { Link } from "react-router-dom";

import type { TextFile } from "@/api/contents";
import type { SharedSkill, SkillChange } from "@/api/shared-skills";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { MarkdownEditor } from "@/components/ui/markdown";
import { SkillPullLink } from "@/features/settings/components/skill-pull-link";
import { useChangeSharedSkill } from "@/features/settings/hooks/use-change-shared-skill";
import { useGetSkillText } from "@/features/settings/hooks/use-get-skill-text";
import { SkillAction } from "@/features/settings/utils/shared-skills";
import styles from "@styles/app/routes/settings/settings.module.css";
import skillStyles from "@styles/features/settings/components/shared-skills.module.css";

/** 기본 브랜치의 SKILL.md 를 고쳐 PR 로 올립니다. backTo 는 돌아갈 상세 화면입니다. */
export function SharedSkillEditor(props: { repo: string; defaultBranch: string; skill: SharedSkill; backTo: string }): JSX.Element {
  const path: string = `${props.skill.path}/SKILL.md`;
  const textQuery: UseQueryResult<TextFile | null, Error> = useGetSkillText(props.repo, props.defaultBranch, path);
  const save: UseMutationResult<string, Error, SkillChange> = useChangeSharedSkill();
  const [text, setText] = useState<string | null>(null);
  if (textQuery.isPending) {
    return <QueryLoading />;
  }
  if (textQuery.isLoadingError) {
    return <QueryErrorNotice error={textQuery.error} />;
  }
  const original: string = textQuery.data?.text ?? "";
  const current: string = text ?? original;

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    save.mutate({
      repo: props.repo,
      action: SkillAction.UPDATE,
      group: props.skill.group,
      name: props.skill.name,
      files: [{ path: path, text: current }],
    });
  }

  return (
    <form className={styles.card} onSubmit={submit}>
      <h3>{props.skill.name} 고치기</h3>
      <p className={styles.description}><span className="data">{props.defaultBranch}</span> 의 SKILL.md 를 고쳐 PR 로 올려요.</p>
      <MarkdownEditor label="SKILL.md" value={current} onChange={setText} preview="live" height={560} />
      <div className={`${styles.row} ${skillStyles.formActions}`}>
        <Link className="button" to={props.backTo}>{save.isSuccess ? "상세로 돌아가기" : "취소"}</Link>
        <button type="submit" data-variant="primary" disabled={current === original || save.isPending || save.isSuccess}>
          PR 올리기
        </button>
      </div>
      <SkillPullLink save={save} />
    </form>
  );
}
