import type { JSX } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import type { SkillFileChange } from "@/features/skills/types/skill-file-change";
import { type SkillChangeListView, useSkillChangeList } from "@/features/skills/hooks/use-skill-change-list";
import styles from "./skills-card.module.css";

/** 버전을 올리면 바뀌는 스킬 파일을 보여 줍니다. base 가 빈 글자면 기본 브랜치를 따라가는 중이라 고정의 뜻을 알립니다. */
export function SkillChangeList({ repo, base, head }: { repo: string; base: string; head: string }): JSX.Element {
  const view: SkillChangeListView = useSkillChangeList(repo, base, head);
  if (view.status === "following") {
    return <p>지금은 기본 브랜치를 따라가요. 최신 커밋으로 고정하면 스킬 저장소가 바뀌어도 이 버전을 계속 써요.</p>;
  }
  if (view.status === "pending") {
    return <p role="status">바뀐 파일을 읽는 중이에요.</p>;
  }
  if (view.status === "error") {
    return <QueryErrorNotice error={view.error} />;
  }
  if (view.changes.length === 0) {
    return <p>skills/ 아래에서 바뀐 파일이 없어요.</p>;
  }
  return (
    <ul className={styles.dataCode}>
      {view.changes.map((file: SkillFileChange): JSX.Element => <li key={file.filename}>{file.status} {file.filename}</li>)}
    </ul>
  );
}
