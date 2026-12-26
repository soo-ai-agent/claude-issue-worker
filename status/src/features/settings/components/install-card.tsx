import type { UseMutationResult } from "@tanstack/react-query";
import { type JSX, useState } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import { CheckRow } from "@/features/settings/components/check-row";
import { SecretRow } from "@/features/settings/components/secret-row";
import { WorkflowRow } from "@/features/settings/components/workflow-row";
import { type InstallCardView, useInstallCard } from "@/features/settings/hooks/use-install-card";
import type { WorkflowCheck } from "@/features/settings/utils/install-workflows";
import { StatusTone } from "@/types/status-tone";
import styles from "./settings.module.css";

function getSummaryBadge(unreadyCount: number, hasSecret: boolean | null): JSX.Element {
  if (unreadyCount > 0) {
    return <StatusBadge tone={StatusTone.FAILED} label={`꼭 필요한 워크플로 ${unreadyCount}개가 없거나 꺼졌어요`} />;
  }
  if (hasSecret === false) {
    return <StatusBadge tone={StatusTone.WAITING} label="로그인 키를 확인해 주세요" />;
  }
  if (hasSecret === null) {
    return <StatusBadge tone={StatusTone.IDLE} label="로그인 키는 확인 못 함" />;
  }
  return <StatusBadge tone={StatusTone.OK} label="엔진이 돌 준비가 됐어요" />;
}

interface InstallCardProps {
  readonly restart: UseMutationResult<void, Error, void>;
}

export function InstallCard({ restart }: InstallCardProps): JSX.Element {
  const view: InstallCardView = useInstallCard();
  const [isRestarting, setIsRestarting] = useState<boolean>(false);

  function closeConfirm(): void {
    setIsRestarting(false);
  }

  function confirmRestart(): void {
    restart.mutate(undefined, { onSettled: closeConfirm });
  }

  if (view.status === "pending") {
    return <QueryLoading />;
  }
  if (view.status === "error") {
    return <QueryErrorNotice error={view.error} />;
  }
  return (
    <Section
      title="설치 점검"
      description="「선택」은 그 기능을 쓸 때만 있으면 돼요."
      actions={getSummaryBadge(view.unreadyCount, view.check.hasSecret)}
    >
      <ul className={styles.checks}>
        {view.workflows.map((workflow: WorkflowCheck): JSX.Element => <WorkflowRow key={workflow.workflow.file} check={workflow} />)}
        <CheckRow
          name="설정 파일"
          path=".github/claude.yml"
          detail="이 설정 화면에서 고친 값이 여기에 저장돼요."
          tone={view.check.hasSettings ? StatusTone.OK : StatusTone.IDLE}
          label={view.check.hasSettings ? "있음" : "없음 · 기본값으로 돌아요"}
        />
        <CheckRow
          name="claude 라벨"
          detail="이 라벨이 붙은 이슈만 엔진이 집어요."
          tone={view.check.hasLabel ? StatusTone.OK : StatusTone.WAITING}
          label={view.check.hasLabel ? "있음" : "없음"}
        />
        <SecretRow hasSecret={view.check.hasSecret} />
      </ul>
      <div className={styles.row}>
        <Button onClick={view.recheck}>다시 점검</Button>
        <Button data-variant={view.unreadyCount > 0 ? "primary" : undefined} disabled={restart.isPending} onClick={(): void => setIsRestarting(true)}>
          {restart.isPending ? "띄우는 중…" : "엔진 재시작"}
        </Button>
        <span role="status" className={styles.done}>{restart.isSuccess ? "착수를 켜고 한 번 띄웠어요." : null}</span>
      </div>
      {restart.isError ? <QueryErrorNotice error={restart.error} /> : null}
      {isRestarting
        ? (
          <ConfirmDialog
            title="착수 워크플로를 켜고 한 번 띄울까요?"
            confirmLabel="재시작"
            isPending={restart.isPending}
            onConfirm={confirmRestart}
            onClose={closeConfirm}
          >
            <p>착수 워크플로가 꺼져 있으면 켜고, 바로 한 번 실행해요. 멈춘 실행과 기다리는 이슈를 다시 살펴요.</p>
          </ConfirmDialog>
        )
        : null}
    </Section>
  );
}
