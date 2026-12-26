import { type JSX, useState } from "react";
import { Link } from "react-router-dom";

import { PageHeader } from "@/components/layouts/page-header";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { RefetchFailure } from "@/components/query/refetch-failure";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import { ISSUES_FLOW_PATH } from "@/config/paths";
import { DispatchRuns } from "@/features/dashboard/components/automation/dispatch-runs";
import { type AutomationPanelView, useAutomationPanel } from "@/features/dashboard/hooks/use-automation-panel";
import { StatusTone } from "@/types/status-tone";
import styles from "./automation-panel.module.css";

/** 자동화가 켜졌는지 보고 켜거나 끕니다. 최근 착수 실행도 함께 보여 줘요. */
export function AutomationPanel(): JSX.Element {
  const view: AutomationPanelView = useAutomationPanel();
  const [isConfirming, setIsConfirming] = useState<boolean>(false);
  if (view.status === "pending") {
    return <QueryLoading />;
  }
  if (view.status === "error") {
    return <QueryErrorNotice error={view.error} />;
  }

  const isChanging: boolean = view.isEnabling || view.isDisabling;

  function closeConfirm(): void {
    setIsConfirming(false);
  }

  return (
    <section>
      <PageHeader title="자동화">
        {view.isActive
          ? <Button data-variant="danger" disabled={isChanging} onClick={(): void => setIsConfirming(true)}>{view.isDisabling ? "끄는 중…" : "자동화 끄기"}</Button>
          : <Button data-variant="primary" disabled={isChanging} onClick={view.enable}>{view.isEnabling ? "켜는 중…" : "자동화 켜기"}</Button>}
      </PageHeader>
      {view.enableError === null ? null : <QueryErrorNotice error={view.enableError} />}
      {view.disableError === null ? null : <QueryErrorNotice error={view.disableError} />}
      <RefetchFailure isRefetchError={view.isRefetchError} />
      <Section title="지금 상태">
        <p className={styles.statusText}>
          {view.isActive
            ? <StatusBadge tone={StatusTone.OK} label="켜져 있어요" />
            : <StatusBadge tone={StatusTone.IDLE} label="꺼져 있어요" />}
          <span>
            {view.isActive
              ? "10분마다 맡길 이슈를 찾고, 멈춘 일을 이어 가요."
              : "켜기 전까지 새 이슈를 맡지 않아요."}
          </span>
        </p>
        <p className={styles.more}><Link to={ISSUES_FLOW_PATH}>단계별 흐름 보기</Link></p>
      </Section>
      <DispatchRuns runs={view.dispatchRuns} />
      {isConfirming
        ? (
          <ConfirmDialog title="자동화를 끌까요?" confirmLabel="자동화 끄기" isPending={view.isDisabling} onConfirm={(): void => view.disable(closeConfirm)} onClose={closeConfirm}>
            <p>끄면 이 일들이 멈춰요.</p>
            <ul>
              <li>새 이슈 착수</li>
              <li>사용량 한도가 풀린 뒤 이어 돌기</li>
              <li>CI 실패 고치기와 병합 관문 확인</li>
              <li>병합된 PR 정리</li>
            </ul>
            <p>이미 착수한 이슈는 일꾼, 테스터, 리뷰어가 서로를 바로 불러 재작업 상한까지 계속 돌아요.</p>
          </ConfirmDialog>
        )
        : null}
    </section>
  );
}
