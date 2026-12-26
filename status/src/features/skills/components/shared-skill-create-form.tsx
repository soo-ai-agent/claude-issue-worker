import type { ChangeEvent, FormEvent, JSX } from "react";
import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { SKILLS_LIST_PATH, TOKEN_PATH } from "@/config/paths";
import { SkillPullLink } from "@/features/skills/components/skill-pull-link";
import { SkillsUnavailable } from "@/features/skills/components/skills-unavailable";
import { type SharedSkillCreateFormView, useSharedSkillCreateForm } from "@/features/skills/hooks/use-shared-skill-create-form";
import styles from "./skills-card.module.css";
import skillStyles from "./shared-skills.module.css";

/** SKILL.md 와 PURPOSE.md 틀로 새 스킬을 만드는 PR 을 올립니다. 올린 뒤에는 스킬 목록으로 돌아갑니다. */
export function SharedSkillCreateForm(): JSX.Element {
  const form: SharedSkillCreateFormView = useSharedSkillCreateForm();
  if (form.status === "readonly") {
    return (
      <EmptyState
        title="지금 토큰으로는 새 스킬을 올릴 수 없어요."
        description="스킬 저장소에 쓰기 권한이 있는 토큰으로 바꾸면 올릴 수 있어요."
        action={<Link className="button" to={TOKEN_PATH}>토큰 바꾸기</Link>}
      />
    );
  }
  if (form.status !== "success") {
    return <SkillsUnavailable view={form} />;
  }

  // 위 이른 return 으로 좁힌 form 을 쓰므로 화살표 함수로 쓴다
  const submit: (event: FormEvent<HTMLFormElement>) => void = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    form.submit();
  };

  return (
    <form className={styles.card} onSubmit={submit}>
      <h3>새 스킬</h3>
      <div className={styles.form}>
        <label className={styles.field}>
          그룹
          <select value={form.group} onChange={(event: ChangeEvent<HTMLSelectElement>): void => form.changeGroup(event.target.value)}>
            {form.groups.map((group: string): JSX.Element => <option key={group} value={group}>{group}</option>)}
          </select>
        </label>
        <label className={styles.field}>
          이름
          <input required placeholder="예: my-skill" value={form.name} onChange={(event: ChangeEvent<HTMLInputElement>): void => form.changeName(event.target.value)} />
        </label>
      </div>
      <label className={styles.field}>
        설명
        <input
          required
          placeholder="언제 이 스킬을 쓰는지 한 줄로 적어요."
          value={form.description}
          onChange={(event: ChangeEvent<HTMLInputElement>): void => form.changeDescription(event.target.value)}
        />
      </label>
      <span className={styles.description}>틀만 만들어 PR 로 올려요. 본문은 병합하기 전에 채워요.</span>
      {form.problem === null ? null : <p role="alert">{form.problem}</p>}
      {/* 버튼 줄의 두 클래스는 서로 다른 CSS 파일의 것이라 한 이름으로 묶지 못했다(다른 파일끼리 composes 하면 실리는 순서가 바뀐다) */}
      <div className={`${styles.row} ${skillStyles.formActions}`}>
        <Link className="button" to={SKILLS_LIST_PATH}>{form.state.status === "success" ? "목록으로 돌아가기" : "취소"}</Link>
        <Button type="submit" data-variant="primary" disabled={form.state.status === "pending" || form.state.status === "success"}>PR 올리기</Button>
      </div>
      <SkillPullLink state={form.state} />
    </form>
  );
}
