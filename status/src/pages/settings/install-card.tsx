// 「설치 점검」 카드. 엔진이 돌려면 작업 저장소에 있어야 하는 것을 하나씩 확인하고, 빠진 것을 채우는 길을 알려 준다
import { useQuery } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import { Link } from "react-router-dom";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import noticeStyles from "@/components/query/query-notice.module.css";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import { ENGINE_REPOSITORY_URL, REPOSITORY } from "@/config/dashboard";
import { EngineWorkflow } from "@/config/engine";
import { NEW_ISSUE_PATH, TESTS_PATH, TOKEN_PATH } from "@/config/paths";
import { useChangeAutomation } from "@/features/dashboard/hooks/use-change-automation";
import styles from "@/features/settings/components/settings.module.css";
import {
  countUnready,
  makeWorkflowChecks,
  type WorkflowCheck,
  WorkflowState,
} from "@/features/settings/utils/install-workflows";
import { getMissingLabels } from "@/features/tests/utils/tester-settings";
import { isNotFound } from "@/lib/error-message";
import { settingsFileOptions } from "@/lib/github/settings";
import { installCheckOptions } from "@/lib/github/setup";
import { StatusTone } from "@/types/shared";

const REPOSITORY_URL = `https://github.com/${REPOSITORY}`;

export function InstallCard() {
  const installQuery = useQuery(installCheckOptions());
  const settingsQuery = useQuery(settingsFileOptions());
  const { enable: restart } = useChangeAutomation();
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);

  function closeConfirm() {
    setIsConfirmOpen(false);
  }

  function confirmRestart() {
    restart.mutate(undefined, { onSettled: closeConfirm });
  }

  function recheck() {
    void installQuery.refetch();
    void settingsQuery.refetch();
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
  const emptyTesterLabels = findEmptyTesterLabels(workflowChecks, settingsQuery.data?.values);
  const dispatchState = findState(workflowChecks, EngineWorkflow.DISPATCH);
  const runLabel = getRunLabel(dispatchState);

  return (
    <Section
      title="설치 점검"
      description="「선택」은 그 기능을 쓸 때만 있으면 돼요."
      actions={
        <SummaryBadge
          unreadyCount={unreadyCount}
          hasSecret={hasSecret}
          hasEmptyTesterSetting={emptyTesterLabels.length > 0}
        />
      }
    >
      <ul className={styles.checks}>
        {workflowChecks.map((check) => (
          <WorkflowRow
            key={check.workflow.file}
            check={check}
            emptyTesterLabels={emptyTesterLabels}
          />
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
          detail={
            <>
              이 라벨이 붙은 이슈만 엔진이 집어요. <Link to={NEW_ISSUE_PATH}>새 이슈</Link>로 맡기면
              함께 생겨요. GitHub 에서 직접 이슈를 만들 거면 먼저 만들어 주세요.{" "}
              <NewTabLink href={`${REPOSITORY_URL}/labels`}>GitHub 에서 라벨 만들기</NewTabLink>
            </>
          }
          tone={hasLabel ? StatusTone.OK : StatusTone.WAITING}
          label={hasLabel ? "있음" : "없음"}
        />
        <SecretRow hasSecret={hasSecret} />
        <CheckRow
          name="PR 열기 허용"
          detail={
            <>
              일꾼이 PR 을 열려면 GitHub 설정의 「Allow GitHub Actions to create and approve pull
              requests」가 켜져 있어야 해요. 대시보드가 읽을 수 없는 설정이라 직접 확인해 주세요.{" "}
              <NewTabLink href={`${REPOSITORY_URL}/settings/actions`}>
                GitHub 에서 확인하기
              </NewTabLink>
            </>
          }
          tone={StatusTone.IDLE}
          label="직접 확인"
        />
      </ul>
      <div className={styles.row}>
        <Button onClick={recheck}>다시 점검</Button>
        <Button
          data-variant={dispatchState === WorkflowState.OFF ? "primary" : undefined}
          // 자동화를 돌리는 파일이 없으면 눌러도 실패만 한다
          disabled={restart.isPending || dispatchState === WorkflowState.MISSING}
          onClick={() => setIsConfirmOpen(true)}
        >
          {restart.isPending ? "돌리는 중…" : runLabel}
        </Button>
        {/* 방금 누른 것이 실패했으면 아래의 빨간 알림이 같은 말을 한다 */}
        {dispatchState === WorkflowState.MISSING && !restart.isError && (
          <span className={styles.description}>
            자동화를 돌리는 파일(claude-dispatch.yml)이 아직 없어요. 위에서 이 파일의 「넣을 파일
            보기」로 넣은 뒤에 눌러 주세요.
          </span>
        )}
        <span role="status" className={styles.done}>
          {restart.isSuccess && "자동화를 한 번 돌렸어요."}
        </span>
      </div>
      {restart.isError && <RestartFailure error={restart.error} />}
      {isConfirmOpen && (
        <ConfirmDialog
          title="자동화를 지금 한 번 돌릴까요?"
          confirmLabel={runLabel}
          isPending={restart.isPending}
          onConfirm={confirmRestart}
          onClose={closeConfirm}
        >
          <p>
            자동화가 꺼져 있으면 켜고, 바로 한 번 돌려요. 멈춘 실행과 기다리는 이슈를 다시 살펴요.
          </p>
        </ConfirmDialog>
      )}
    </Section>
  );
}

// 자동화를 돌리는 파일이 없어서 실패했으면(404) 토큰이 아니라 위의 「없음」 줄을 가리킨다.
// 점검한 뒤에 파일이 지워졌을 때 온다. 실패하면 점검을 다시 읽으므로 그 줄은 이미 「없음」이다
function RestartFailure({ error }: { error: Error }) {
  if (isNotFound(error)) {
    return (
      <p className={noticeStyles.error} role="alert">
        자동화를 돌리는 파일(claude-dispatch.yml)을 찾지 못했어요. 위에서 이 파일의 「넣을 파일
        보기」로 넣어 주세요.
      </p>
    );
  }
  return <QueryErrorNotice error={error} />;
}

interface SummaryBadgeProps {
  unreadyCount: number;
  hasSecret: boolean | null;
  hasEmptyTesterSetting: boolean;
}

function SummaryBadge({ unreadyCount, hasSecret, hasEmptyTesterSetting }: SummaryBadgeProps) {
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
  if (hasEmptyTesterSetting) {
    return <StatusBadge tone={StatusTone.WAITING} label="테스터 설정을 채워 주세요" />;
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

interface WorkflowRowProps {
  check: WorkflowCheck;
  // 테스터 줄만 쓴다
  emptyTesterLabels: string[];
}

function WorkflowRow({ check, emptyTesterLabels }: WorkflowRowProps) {
  const { file, role, detail, isRequired } = check.workflow;
  if (file === EngineWorkflow.TEST && emptyTesterLabels.length > 0) {
    return (
      <CheckRow
        name={role}
        detail={
          <>
            이대로면 PR 이 올라와도 테스터가 테스트하지 못하고 멈춰요.{" "}
            <Link to={`${TESTS_PATH}/settings`}>빠른 설정으로 채우기</Link>
          </>
        }
        isOptional={!isRequired}
        tone={StatusTone.WAITING}
        label={`${emptyTesterLabels.join("·")} 비어 있음`}
      />
    );
  }
  return (
    <CheckRow
      name={role}
      path={`.github/workflows/${file}`}
      detail={
        <>
          {detail} <WorkflowFix check={check} />
        </>
      }
      isOptional={!isRequired}
      tone={getWorkflowTone(check)}
      label={WORKFLOW_LABELS[check.state]}
    />
  );
}

// 없거나 꺼진 워크플로를 고치는 길
function WorkflowFix({ check }: { check: WorkflowCheck }) {
  const { file } = check.workflow;
  if (check.state === WorkflowState.MISSING) {
    return (
      <>
        이 경로에 파일을 넣으면 돼요.{" "}
        <NewTabLink href={`${ENGINE_REPOSITORY_URL}/blob/main/template/.github/workflows/${file}`}>
          넣을 파일 보기
        </NewTabLink>
      </>
    );
  }
  if (file === EngineWorkflow.DISPATCH) {
    return "아래 「자동화 켜기」로 켤 수 있어요.";
  }
  return (
    <NewTabLink href={`${REPOSITORY_URL}/actions/workflows/${file}`}>GitHub 에서 켜기</NewTabLink>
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
      detail={
        <>
          저장소 Secret 에 없어요. 로컬에서 <code>claude setup-token</code> 으로 만든 값을 이
          이름으로 넣어 주세요. 조직 Secret 으로 넣었다면 괜찮아요.{" "}
          <NewTabLink href={`${REPOSITORY_URL}/settings/secrets/actions`}>
            GitHub 에서 넣기
          </NewTabLink>
        </>
      }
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

function NewTabLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
      <span className="sr-only"> (새 탭)</span>
    </a>
  );
}

function findState(checks: WorkflowCheck[], file: EngineWorkflow): WorkflowState {
  const found = checks.find((check) => check.workflow.file === file);
  return found === undefined ? WorkflowState.MISSING : found.state;
}

// 테스터가 켜져 있는데 꼭 적어야 하는 설정이 비어 있으면 첫 PR 에서 테스터가 멈춘다. 그 설정의 이름을 돌려준다
function findEmptyTesterLabels(
  checks: WorkflowCheck[],
  values: Record<string, string> | undefined,
): string[] {
  // 설정 파일을 받는 중이거나 읽지 못했으면 비었다고 하지 않는다
  if (values === undefined) {
    return [];
  }
  if (findState(checks, EngineWorkflow.TEST) !== WorkflowState.ON) {
    return [];
  }
  return getMissingLabels(values);
}

// 자동화가 꺼져 있을 때는 「자동화」 화면의 버튼과 같은 말을 쓴다
function getRunLabel(dispatchState: WorkflowState): string {
  return dispatchState === WorkflowState.OFF ? "자동화 켜기" : "지금 한 번 돌리기";
}
