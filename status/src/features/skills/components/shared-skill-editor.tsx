import type { ChangeEvent, FormEvent, JSX } from "react";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { Button } from "@/components/ui/button";
import { MarkdownEditor } from "@/components/ui/markdown";
import type { SharedSkill } from "@/features/skills/types/shared-skill";
import { SkillPullLink } from "@/features/skills/components/skill-pull-link";
import { type SharedSkillEditorView, useSharedSkillEditor } from "@/features/skills/hooks/use-shared-skill-editor";
import styles from "./skills-card.module.css";
import skillStyles from "./shared-skills.module.css";

export function SharedSkillEditor({ repo, defaultBranch, skill, backTo }: { repo: string; defaultBranch: string; skill: SharedSkill; backTo: string }): JSX.Element {
  const editor: SharedSkillEditorView = useSharedSkillEditor(repo, defaultBranch, skill);
  if (editor.status === "pending") {
    return <QueryLoading />;
  }
  if (editor.status === "error") {
    return <QueryErrorNotice error={editor.error} />;
  }
  const isBusy: boolean = editor.state.status === "pending" || editor.state.status === "success";

  const submit: (event: FormEvent<HTMLFormElement>) => void = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    editor.submit();
  };

  return (
    <form className={styles.card} onSubmit={submit}>
      <h3>{skill.name} 고치기</h3>
      {editor.hasHead
        ? (
          <label className={styles.field}>
            머리말
            <span className={styles.description}>
              스킬 이름(name)과 언제 쓰는지(description)예요. 맨 위와 맨 아래의 --- 줄은 그대로 두세요.
            </span>
            <textarea
              className={skillStyles.frontmatter}
              rows={Math.min(editor.headLineCount, 12)}
              spellCheck={false}
              value={editor.head}
              onChange={(event: ChangeEvent<HTMLTextAreaElement>): void => editor.changeHead(event.target.value)}
            />
          </label>
        )
        : null}
      <MarkdownEditor
        label={editor.hasHead ? "SKILL.md 본문" : "SKILL.md"}
        value={editor.body}
        onChange={editor.changeBody}
        preview="live"
        height={560}
      />
      <div className={`${styles.row} ${skillStyles.formActions}`}>
        <Link className="button" to={backTo}>{editor.state.status === "success" ? "상세로 돌아가기" : "취소"}</Link>
        <Button type="submit" data-variant="primary" disabled={!editor.isChanged || isBusy}>
          PR 올리기
        </Button>
      </div>
      <SkillPullLink state={editor.state} />
    </form>
  );
}
