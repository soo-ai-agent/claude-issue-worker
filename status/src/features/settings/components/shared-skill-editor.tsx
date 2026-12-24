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
import { splitFrontmatter } from "@/features/workspace/utils/workspace";
import styles from "@styles/app/routes/settings/settings.module.css";
import skillStyles from "@styles/features/settings/components/shared-skills.module.css";

/** 기본 브랜치의 SKILL.md 를 고쳐 PR 로 올립니다. backTo 는 돌아갈 상세 화면입니다. */
export function SharedSkillEditor(props: { repo: string; defaultBranch: string; skill: SharedSkill; backTo: string }): JSX.Element {
  const path: string = `${props.skill.path}/SKILL.md`;
  const textQuery: UseQueryResult<TextFile | null, Error> = useGetSkillText(props.repo, props.defaultBranch, path);
  const save: UseMutationResult<string, Error, SkillChange> = useChangeSharedSkill();
  // 머리말(--- 사이)과 본문을 따로 고친다. 마크다운 미리보기는 머리말을 큰 제목 한 덩어리로 그리기 때문이다. 고치기 전에는 null
  const [head, setHead] = useState<string | null>(null);
  const [body, setBody] = useState<string | null>(null);
  if (textQuery.isPending) {
    return <QueryLoading />;
  }
  if (textQuery.isLoadingError) {
    return <QueryErrorNotice error={textQuery.error} />;
  }
  const original: string = textQuery.data?.text ?? "";
  const originalBody: string = splitFrontmatter(original).body;
  // 맨 위 --- 줄부터 닫는 --- 줄까지 그대로. 머리말이 없는 파일이면 빈 글자다
  const originalHead: string = original.slice(0, original.length - originalBody.length);
  const headText: string = head ?? originalHead;
  // 머리말 칸 끝의 줄바꿈을 지워도 닫는 --- 줄과 본문 첫 줄이 한 줄로 붙지 않게 한다
  const current: string = (headText === "" || headText.endsWith("\n") ? headText : `${headText}\n`) + (body ?? originalBody);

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
      {/* ponytail: 머리말이 없는 파일에는 머리말 칸을 두지 않는다. 그런 파일에 머리말을 더하려면 본문 맨 위에 적는다 */}
      {originalHead === ""
        ? null
        : (
          <label className={styles.field}>
            머리말
            <span className={styles.description}>
              --- 줄 사이에 스킬 이름(name)과 언제 쓰는지(description)를 적어요. 맨 위와 맨 아래의 --- 줄은 그대로 두세요.
            </span>
            <textarea
              className={skillStyles.frontmatter}
              rows={Math.min(originalHead.split("\n").length, 12)}
              spellCheck={false}
              value={head ?? originalHead}
              onChange={(event): void => setHead(event.target.value)}
            />
          </label>
        )}
      <MarkdownEditor
        label={originalHead === "" ? "SKILL.md" : "SKILL.md 본문"}
        value={body ?? originalBody}
        onChange={setBody}
        preview="live"
        height={560}
      />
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
