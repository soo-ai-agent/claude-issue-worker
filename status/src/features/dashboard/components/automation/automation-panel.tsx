import { useState } from "react";
import { Link } from "react-router-dom";

import { PageHeader } from "@/components/layouts/page-header";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { Button } from "@/components/ui/button";
import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import { ISSUES_FLOW_PATH } from "@/config/paths";
import { DisableAutomationDialog } from "@/features/dashboard/components/automation/disable-automation-dialog";
import { DispatchRuns } from "@/features/dashboard/components/automation/dispatch-runs";
import { useAutomationPanel } from "@/features/dashboard/hooks/use-automation-panel";
import { StatusTone } from "@/types/status-tone";
import styles from "./automation-panel.module.css";

export function AutomationPanel() {
  const view = useAutomationPanel();
  const [isConfirming, setIsConfirming] = useState(false);
  if (view.status === "pending") {
    return <QueryLoading />;
  }
  if (view.status === "error") {
    return <QueryErrorNotice error={view.error} />;
  }

  const isChanging = view.isEnabling || view.isDisabling;

  function openConfirm() {
    setIsConfirming(true);
  }

  function closeConfirm() {
    setIsConfirming(false);
  }

  return (
    <section>
      <PageHeader title="자동화">
        {view.isAutomationOn ? (
          <Button data-variant="danger" disabled={isChanging} onClick={openConfirm}>
            {view.isDisabling ? "끄는 중…" : "자동화 끄기"}
          </Button>
        ) : (
          <Button data-variant="primary" disabled={isChanging} onClick={view.enable}>
            {view.isEnabling ? "켜는 중…" : "자동화 켜기"}
          </Button>
        )}
      </PageHeader>
      {view.enableError === null ? null : <QueryErrorNotice error={view.enableError} />}
      {view.disableError === null ? null : <QueryErrorNotice error={view.disableError} />}
      <RefetchFailure isRefetchError={view.isRefetchError} />
      <Section title="지금 상태">
        <p className={styles.statusText}>
          {view.isAutomationOn ? (
            <StatusBadge tone={StatusTone.OK} label="켜져 있어요" />
          ) : (
            <StatusBadge tone={StatusTone.IDLE} label="꺼져 있어요" />
          )}
          <span>
            {view.isAutomationOn
              ? "10분마다 맡길 이슈를 찾고, 멈춘 일을 이어 가요."
              : "켜기 전까지 새 이슈를 맡지 않아요."}
          </span>
        </p>
        <p className={styles.more}>
          <Link to={ISSUES_FLOW_PATH}>단계별 흐름 보기</Link>
        </p>
      </Section>
      <DispatchRuns runs={view.dispatchRuns} />
      {isConfirming ? (
        <DisableAutomationDialog
          isDisabling={view.isDisabling}
          onConfirm={() => view.disable(closeConfirm)}
          onClose={closeConfirm}
        />
      ) : null}
    </section>
  );
}
