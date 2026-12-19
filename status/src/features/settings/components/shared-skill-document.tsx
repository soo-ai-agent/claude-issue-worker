import type { UseQueryResult } from "@tanstack/react-query";
import type { JSX } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { useGetSkillView } from "@/features/settings/hooks/use-get-skill-view";
import skillStyles from "@styles/features/settings/components/shared-skills.module.css";

/** 스킬 폴더의 마크다운 파일 하나를 GitHub 이 그린 모양으로 보여 줍니다. */
export function SharedSkillDocument(
  { repo, readRef, path, title }: { repo: string; readRef: string; path: string; title: string },
): JSX.Element {
  const viewQuery: UseQueryResult<string, Error> = useGetSkillView(repo, readRef, path);
  if (viewQuery.isPending) {
    return <QueryLoading />;
  }
  if (viewQuery.isLoadingError) {
    return <QueryErrorNotice error={viewQuery.error} />;
  }
  return (
    <section className={skillStyles.document}>
      <h3>{title}</h3>
      {viewQuery.data === ""
        ? <p>{title} 이 없어요.</p>
        // GitHub 이 마크다운을 그리며 스크립트와 이벤트 속성을 걸러 낸 HTML 이다
        : <article className={skillStyles.markdown} dangerouslySetInnerHTML={{ __html: viewQuery.data }} />}
    </section>
  );
}
