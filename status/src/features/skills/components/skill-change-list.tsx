import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { useSkillChangeList } from "@/features/skills/hooks/use-skill-change-list";
import styles from "./skills-card.module.css";

export function SkillChangeList({
  repo,
  base,
  head,
}: {
  repo: string;
  base: string;
  head: string;
}) {
  const view = useSkillChangeList(repo, base, head);
  if (view.status === "following") {
    return (
      <p>
        지금은 기본 브랜치를 따라가요. 최신 커밋으로 고정하면 스킬 저장소가 바뀌어도 이 버전을 계속
        써요.
      </p>
    );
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
      {view.changes.map((file) => (
        <li key={file.filename}>
          {file.status} {file.filename}
        </li>
      ))}
    </ul>
  );
}
