import { type JSX, useState } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Section } from "@/components/ui/section";
import { McpServerAddForm } from "@/features/settings/components/mcp-server-add-form";
import { McpServerTable } from "@/features/settings/components/mcp-server-table";
import { type McpSettingsView, useMcpSettings } from "@/features/settings/hooks/use-mcp-settings";
import styles from "./settings.module.css";

/** 「MCP 서버」 설정입니다. 등록된 서버를 보고, 빼고, 더합니다. */
export function McpSettings(): JSX.Element {
  const view: McpSettingsView = useMcpSettings();
  // 뺄지 묻고 있는 서버의 이름
  const [removing, setRemoving] = useState<string | null>(null);

  function closeConfirm(): void {
    setRemoving(null);
  }

  if (view.status === "pending") {
    return <QueryLoading />;
  }
  if (view.status === "error") {
    return <QueryErrorNotice error={view.error} />;
  }
  return (
    <>
      <Section
        title="등록된 서버"
        description="Claude 에게 도구를 더해 주는 프로그램이에요. 일꾼, 테스터, 「대화로 작업」이 묻지 않고 써요."
      >
        <p className={styles.warning} role="note">
          <strong>토큰은 직접 적지 마세요.</strong> 서버 목록은 커밋돼 누구나 볼 수 있어요. 토큰 자리에는 <code>${"{이름}"}</code> 처럼 적고,
          실제 값은 Actions Secret <code>CLAUDE_MCP_ENV</code> 에 한 줄에 하나씩 <code>이름=값</code> 으로 적어 두세요.
        </p>
        {view.rows.length === 0
          ? (
            <EmptyState
              title="아직 등록된 MCP 서버가 없어요."
              description="없어도 엔진은 잘 돌아요."
            />
          )
          : <McpServerTable rows={view.rows} isSaving={view.isSaving} onRemove={setRemoving} />}
        {view.saveError === null ? null : <QueryErrorNotice error={view.saveError} />}
      </Section>
      {removing === null
        ? null
        : (
          <ConfirmDialog
            title={`${removing} 서버를 뺄까요?`}
            confirmLabel="빼기"
            isPending={view.isSaving}
            onConfirm={(): void => view.remove(removing, closeConfirm)}
            onClose={closeConfirm}
          >
            <p>.mcp.json 에서 이 서버를 지우고 기본 브랜치에 커밋해요. 그다음부터 일꾼, 테스터, 「대화로 작업」이 이 서버의 도구를 쓰지 못해요.</p>
          </ConfirmDialog>
        )}
      <Section title="서버 추가">
        <McpServerAddForm isSaving={view.isSaving} onAdd={view.add} />
      </Section>
    </>
  );
}
