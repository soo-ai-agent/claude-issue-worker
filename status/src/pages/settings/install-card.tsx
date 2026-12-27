// 「설치 점검」 카드. 엔진이 돌려면 작업 저장소에 있어야 하는 것을 하나씩 확인한다
import { useQuery } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import { TOKEN_PATH } from "@/config/paths";
import { useChangeAutomation } from "@/features/dashboard/hooks/use-change-automation";
import styles from "@/features/settings/components/settings.module.css";
import {
  countUnready,
  makeWorkflowChecks,
  type WorkflowCheck,
  WorkflowState,
} from "@/features/settings/utils/install-workflows";
import { installCheckOptions } from "@/lib/github/setup";
import { StatusTone } from "@/types/shared";

export function InstallCard() {
  const installQuery = useQuery(installCheckOptions());
  const { enable: restart } = useChangeAutomation();
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);

  function closeConfirm() {
    setIsConfirmOpen(false);
  }

  function confirmRestart() {
    restart.mutate(undefined, { onSettled: closeConfirm });
  }

  if (installQuery.isPending) {
    return <QueryLoading />;
  }
  if (installQuery.isLoadingError) {
    return <QueryErrorNotice error={installQuery.error} />;
  }
  const { workflows, hasSettings, hasLabel, hasSecret } = installQuery.data;
  const workflowChecks = makeWorkflowChecks(workflows);
  const unreadyCount = countUnready(workflowChecks);

  return (
    <Section
      title="설치 점검"
      description="「선택」은 그 기능을 쓸 때만 있으면 돼요."
      actions={<SummaryBadge unreadyCount={unreadyCount} hasSecret={hasSecret} />}
    >
      <ul className={styles.checks}>
        {workflowChecks.map((check) => (
          <WorkflowRow key={check.workflow.file} check={check} />
        ))}
        <CheckRow
          name="설정 파일"
          path=".github/claude.yml"
          detail="이 설정 화면에서 고친 값이 여기에 저장돼요."
          tone={hasSettings ? StatusTone.OK : StatusTone.IDLE}
          label={hasSettings ? "있음" : "없음 · 기본값으로 돌아요"}
        />
        <CheckRow
          name="claude 라벨"
          detail="이 라벨이 붙은 이슈만 엔진이 집어요."
          tone={hasLabel ? StatusTone.OK : StatusTone.WAITING}
          label={hasLabel ? "있음" : "없음"}
        />
        <SecretRow hasSecret={hasSecret} />
      </ul>
      <div className={styles.row}>
        <Button onClick={() => void installQuery.refetch()}>다시 점검</Button>
        <Button
          data-variant={unreadyCount > 0 ? "primary" : undefined}
          disabled={restart.isPending}
          onClick={() => setIsConfirmOpen(true)}
        >
          {restart.isPending ? "띄우는 중…" : "엔진 재시작"}
        </Button>
        <span role="status" className={styles.done}>
          {restart.isSuccess && "착수를 켜고 한 번 띄웠어요."}
        </span>
      </div>
      {restart.isError && <QueryErrorNotice error={restart.error} />}
      {isConfirmOpen && (
        <ConfirmDialog
          title="착수 워크플로를 켜고 한 번 띄울까요?"
          confirmLabel="재시작"
          isPending={restart.isPending}
          onConfirm={confirmRestart}
          onClose={closeConfirm}
        >
          <p>
            착수 워크플로가 꺼져 있으면 켜고, 바로 한 번 실행해요. 멈춘 실행과 기다리는 이슈를 다시
            살펴요.
          </p>
        </ConfirmDialog>
      )}
    </Section>
  );
}

interface SummaryBadgeProps {
  unreadyCount: number;
  hasSecret: boolean | null;
}

function SummaryBadge({ unreadyCount, hasSecret }: SummaryBadgeProps) {
  if (unreadyCount > 0) {
    return (
      <StatusBadge
        tone={StatusTone.FAILED}
        label={`꼭 필요한 워크플로 ${unreadyCount}개가 없거나 꺼졌어요`}
      />
    );
  }
  if (hasSecret === false) {
    return <StatusBadge tone={StatusTone.WAITING} label="로그인 키를 확인해 주세요" />;
  }
  if (hasSecret === null) {
    return <StatusBadge tone={StatusTone.IDLE} label="로그인 키는 확인 못 함" />;
  }
  return <StatusBadge tone={StatusTone.OK} label="엔진이 돌 준비가 됐어요" />;
}

const WORKFLOW_LABELS: Record<WorkflowState, string> = {
  [WorkflowState.ON]: "있음",
  [WorkflowState.OFF]: "꺼짐",
  [WorkflowState.MISSING]: "없음",
};

function WorkflowRow({ check }: { check: WorkflowCheck }) {
  const { file, role, detail, isRequired } = check.workflow;
  return (
    <CheckRow
      name={role}
      path={`.github/workflows/${file}`}
      detail={detail}
      isOptional={!isRequired}
      tone={getWorkflowTone(check)}
      label={WORKFLOW_LABELS[check.state]}
    />
  );
}

function getWorkflowTone(check: WorkflowCheck): StatusTone {
  if (check.state === WorkflowState.ON) {
    return StatusTone.OK;
  }
  if (check.state === WorkflowState.OFF) {
    return StatusTone.WAITING;
  }
  return check.workflow.isRequired ? StatusTone.FAILED : StatusTone.IDLE;
}

// 토큰에 Secrets 권한이 없으면 GitHub 이 Secret 이 있는지 알려 주지 않아 hasSecret 이 null 이다
function SecretRow({ hasSecret }: { hasSecret: boolean | null }) {
  const name = "Claude 로그인 키";
  const path = "CLAUDE_CODE_OAUTH_TOKEN";
  if (hasSecret === null) {
    return (
      <CheckRow
        name={name}
        path={path}
        detail={
          <>
            토큰에 Secrets 읽기 권한이 없어요. <Link to={TOKEN_PATH}>토큰 화면</Link>에서 더하면
            확인할 수 있어요.
          </>
        }
        tone={StatusTone.IDLE}
        label="확인 못 함"
      />
    );
  }
  return (
    <CheckRow
      name={name}
      path={path}
      detail="저장소 Secret 에 없어요. 조직 Secret 으로 넣었다면 괜찮아요."
      tone={hasSecret ? StatusTone.OK : StatusTone.WAITING}
      label={hasSecret ? "있음" : "저장소에 없음"}
    />
  );
}

interface CheckRowProps {
  name: string;
  path?: string;
  detail: ReactNode;
  isOptional?: boolean;
  tone: StatusTone;
  label: string;
}

// 확인한 것 하나. 괜찮으면(OK) 이름만, 아니면 어디에 있는 무엇인지도 적는다
function CheckRow({ name, path, detail, isOptional = false, tone, label }: CheckRowProps) {
  const isOk = tone === StatusTone.OK;
  return (
    <li>
      <span className={styles.checkName}>
        <strong>{name}</strong>
        {isOptional && <span className={styles.optional}>선택</span>}
        {!isOk && path !== undefined && <span className={styles.code}>{path}</span>}
        {!isOk && <span className={styles.checkDetail}>{detail}</span>}
      </span>
      <StatusBadge tone={tone} label={label} />
    </li>
  );
}
