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

function summaryBadge(unreadyCount: number, hasSecret: boolean | null): JSX.Element {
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
  // 착수 워크플로를 켜고 한 번 띄우는 변경. 자동화 기능의 것이라 화면이 이어 준다
  readonly restart: UseMutationResult<void, Error, void>;
}

/** 엔진이 돌려면 작업 저장소에 있어야 하는 것들을 점검하고, 착수 워크플로를 다시 띄웁니다. */
export function InstallCard({ restart }: InstallCardProps): JSX.Element {
  const view: InstallCardView = useInstallCard();
  const [isRestarting, setIsRestarting] = useState<boolean>(false);

  function closeConfirm(): void {
    setIsRestarting(false);
  }

  if (view.status === "pending") {
    return <QueryLoading />;
  }
  if (view.status === "error") {
    return <QueryErrorNotice error={view.error} />;
  }
  const { check, workflows, unreadyCount, recheck } = view;
  return (
    <Section
      title="설치 점검"
      description="「선택」은 그 기능을 쓸 때만 있으면 돼요."
      actions={summaryBadge(unreadyCount, check.hasSecret)}
    >
      <ul className={styles.checks}>
        {workflows.map((workflow: WorkflowCheck): JSX.Element => <WorkflowRow key={workflow.workflow.file} check={workflow} />)}
        <CheckRow
          name="설정 파일"
          path=".github/claude.yml"
          detail="이 설정 화면에서 고친 값이 여기에 저장돼요."
          tone={check.hasSettings ? StatusTone.OK : StatusTone.IDLE}
          label={check.hasSettings ? "있음" : "없음 · 기본값으로 돌아요"}
        />
        <CheckRow
          name="claude 라벨"
          detail="이 라벨이 붙은 이슈만 엔진이 집어요."
          tone={check.hasLabel ? StatusTone.OK : StatusTone.WAITING}
          label={check.hasLabel ? "있음" : "없음"}
        />
        <SecretRow hasSecret={check.hasSecret} />
      </ul>
      <div className={styles.row}>
        <Button onClick={recheck}>다시 점검</Button>
        {/* 고칠 게 있을 때만 재시작을 눈에 띄게 한다 */}
        <Button data-variant={unreadyCount > 0 ? "primary" : undefined} disabled={restart.isPending} onClick={(): void => setIsRestarting(true)}>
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
            onConfirm={(): void => restart.mutate(undefined, { onSettled: closeConfirm })}
            onClose={closeConfirm}
          >
            <p>착수 워크플로가 꺼져 있으면 켜고, 바로 한 번 실행해요. 멈춘 실행과 기다리는 이슈를 다시 살펴요.</p>
          </ConfirmDialog>
        )
        : null}
    </Section>
  );
}
