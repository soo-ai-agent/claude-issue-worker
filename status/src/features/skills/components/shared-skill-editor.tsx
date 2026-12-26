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

/** 기본 브랜치의 SKILL.md 를 고쳐 PR 로 올립니다. backTo 는 돌아갈 상세 화면입니다. */
export function SharedSkillEditor({ repo, defaultBranch, skill, backTo }: { repo: string; defaultBranch: string; skill: SharedSkill; backTo: string }): JSX.Element {
  const editor: SharedSkillEditorView = useSharedSkillEditor(repo, defaultBranch, skill);
  if (editor.status === "pending") {
    return <QueryLoading />;
  }
  if (editor.status === "error") {
    return <QueryErrorNotice error={editor.error} />;
  }
  const isBusy: boolean = editor.state.status === "pending" || editor.state.status === "success";

  // 위 이른 return 으로 좁힌 editor 를 쓰므로 화살표 함수로 쓴다
  const submit: (event: FormEvent<HTMLFormElement>) => void = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    editor.submit();
  };

  return (
    <form className={styles.card} onSubmit={submit}>
      <h3>{skill.name} 고치기</h3>
      {/* ponytail: 머리말이 없는 파일에는 머리말 칸을 두지 않는다. 그런 파일에 머리말을 더하려면 본문 맨 위에 적는다 */}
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
      {/* 버튼 줄의 두 클래스는 서로 다른 CSS 파일의 것이라 한 이름으로 묶지 못했다(다른 파일끼리 composes 하면 실리는 순서가 바뀐다) */}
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
