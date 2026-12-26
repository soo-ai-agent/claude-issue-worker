import type { JSX } from "react";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { MarkdownFile } from "@/components/ui/markdown-file";
import { Section } from "@/components/ui/section";
import { type SkillDocumentView, useSkillDocument } from "@/features/skills/hooks/use-skill-document";
import styles from "./skill-document.module.css";

interface SkillDocumentProps {
  readonly repo: string;
  readonly readRef: string;
  readonly path: string;
  readonly title: string;
  readonly description: string;
  readonly editPath?: string;
}

function SkillDocumentBody({ view, title, editPath }: { view: SkillDocumentView; title: string; editPath: string | undefined }): JSX.Element {
  if (view.status === "pending") {
    return <QueryLoading />;
  }
  if (view.status === "error") {
    return <QueryErrorNotice error={view.error} />;
  }
  if (view.status === "success") {
    return <MarkdownFile text={view.text} />;
  }
  return (
    <EmptyState
      compact
      title={view.status === "missing" ? `${title} 파일이 없어요.` : `${title} 파일이 비어 있어요.`}
      description={editPath === undefined ? "스킬 저장소에서 이 파일을 채우면 여기에 보여요." : undefined}
      action={editPath === undefined ? undefined : <Link className="button" to={editPath}>고치기</Link>}
    />
  );
}

export function SkillDocument({ repo, readRef, path, title, description, editPath }: SkillDocumentProps): JSX.Element {
  const view: SkillDocumentView = useSkillDocument(repo, readRef, path);
  return (
    <Section title={title} description={description}>
      <div className={styles.body}>
        <SkillDocumentBody view={view} title={title} editPath={editPath} />
      </div>
    </Section>
  );
}
