import type { UseQueryResult } from "@tanstack/react-query";
import type { JSX } from "react";

import type { TextFile } from "@/api/contents";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { useGetSkillText } from "@/features/settings/hooks/use-get-skill-text";
import { MarkdownFile } from "@/features/workspace/components/markdown-file";
import styles from "@styles/features/skills/components/skill-document.module.css";

interface SkillDocumentProps {
  readonly repo: string;
  readonly readRef: string;
  readonly path: string;
  // 파일 이름. 구획 제목으로 보인다
  readonly title: string;
  // 이 파일이 무엇인지 한 줄로 알려 준다
  readonly description: string;
}

/** 스킬 폴더의 마크다운 파일 하나를 원문으로 읽어 대시보드의 마크다운 모양으로 보여 줍니다. */
export function SkillDocument({ repo, readRef, path, title, description }: SkillDocumentProps): JSX.Element {
  const textQuery: UseQueryResult<TextFile | null, Error> = useGetSkillText(repo, readRef, path);
  let body: JSX.Element;
  if (textQuery.isPending) {
    body = <QueryLoading />;
  } else if (textQuery.isLoadingError) {
    body = <QueryErrorNotice error={textQuery.error} />;
  } else if (textQuery.data === null || textQuery.data.text.trim() === "") {
    body = (
      <EmptyState
        compact
        title={textQuery.data === null ? `${title} 파일이 없어요.` : `${title} 파일이 비어 있어요.`}
        description="스킬 저장소에서 이 파일을 채우면 여기에 보여요."
      />
    );
  } else {
    body = <MarkdownFile text={textQuery.data.text} />;
  }
  return (
    <Section title={title} description={description}>
      <div className={styles.body}>{body}</div>
    </Section>
  );
}
