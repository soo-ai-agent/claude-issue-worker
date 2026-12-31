import { type UseQueryResult } from "@tanstack/react-query";
import type { ReactNode, JSX } from "react";
import { Link } from "react-router";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import { ENGINE_REPOSITORY_URL, REPOSITORY } from "@/config/dashboard";
import { EngineWorkflow } from "@/config/engine";
import { NEW_ISSUE_PATH, TESTS_PATH, TOKEN_PATH } from "@/config/paths";
import styles from "@/features/settings/components/settings.module.css";
import { countUnready, makeWorkflowChecks, type WorkflowCheck, WorkflowState, type WorkflowInfo } from "@/features/settings/utils/install-workflows";
import { getMissingLabels } from "@/features/tests/utils/tester-settings";
import { type SettingsFile } from "@/lib/github/settings";
import { type InstallCheck } from "@/lib/github/setup";
import { InstallActions } from "@/pages/settings/install-actions";
import { StatusTone } from "@/types/status-tone";
import baseStyles from "@/components/ui/base.module.css";
import { useGetSettingsFile } from "@/hooks/use-get-settings-file";
import { useGetInstallCheck } from "@/hooks/use-get-install-check";

const REPOSITORY_URL: string = `https://github.com/${REPOSITORY}`;

export function InstallCard(): JSX.Element {
  const installQuery: UseQueryResult<InstallCheck, Error> = useGetInstallCheck();
  const settingsQuery: UseQueryResult<SettingsFile, Error> = useGetSettingsFile();

  function checkAgain(): void {
    void installQuery.refetch();
    void settingsQuery.refetch();
  }

  if (installQuery.isPending) {
    return <QueryLoading />;
  }
  if (installQuery.isLoadingError) {
    return <QueryErrorNotice error={installQuery.error} />;
  }
  const { workflows, hasSettings, hasLabel, hasSecret }: InstallCheck = installQuery.data;
  const workflowChecks: WorkflowCheck[] = makeWorkflowChecks(workflows);
  const unreadyCount: number = countUnready(workflowChecks);
  const emptyTesterLabels: string[] = findEmptyTesterLabels(workflowChecks, settingsQuery.data?.values);
  const dispatchState: WorkflowState = findState(workflowChecks, EngineWorkflow.DISPATCH);

  return (
    <Section
      title="설치 점검"
      description="「선택」은 그 기능을 쓸 때만 있으면 돼요."
      actions={<SummaryBadge unreadyCount={unreadyCount} hasSecret={hasSecret} hasEmptyTesterSetting={emptyTesterLabels.length > 0} />}
    >
      <ul className={styles.checks}>
        {workflowChecks.map(
          (check: WorkflowCheck): JSX.Element => (
            <WorkflowRow key={check.workflow.file} check={check} emptyTesterLabels={emptyTesterLabels} />
          ),
        )}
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
              이 라벨이 붙은 이슈만 엔진이 집어요. <Link to={NEW_ISSUE_PATH}>새 이슈</Link>로 맡기면 함께 생겨요. GitHub 에서 직접 이슈를 만들 거면 먼저 만들어 주세요.{" "}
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
              일꾼이 PR 을 열려면 GitHub 설정의 「Allow GitHub Actions to create and approve pull requests」가 켜져 있어야 해요. 대시보드가 읽을 수 없는 설정이라 직접 확인해 주세요.{" "}
              <NewTabLink href={`${REPOSITORY_URL}/settings/actions`}>GitHub 에서 확인하기</NewTabLink>
            </>
          }
          tone={StatusTone.IDLE}
          label="직접 확인"
        />
      </ul>
      <InstallActions dispatchState={dispatchState} onCheckAgain={checkAgain} />
    </Section>
  );
}

interface SummaryBadgeProps {
  unreadyCount: number;
  hasSecret: boolean | null;
  hasEmptyTesterSetting: boolean;
}

function SummaryBadge({ unreadyCount, hasSecret, hasEmptyTesterSetting }: SummaryBadgeProps): JSX.Element {
  if (unreadyCount > 0) {
    return <StatusBadge tone={StatusTone.FAILED} label={`꼭 필요한 워크플로 ${unreadyCount}개가 없거나 꺼졌어요`} />;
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
  emptyTesterLabels: string[];
}

function WorkflowRow({ check, emptyTesterLabels }: WorkflowRowProps): JSX.Element {
  const { file, role, detail, isRequired }: WorkflowInfo = check.workflow;
  if (file === EngineWorkflow.TEST && emptyTesterLabels.length > 0) {
    return (
      <CheckRow
        name={role}
        detail={
          <>
            이대로면 PR 이 올라와도 테스터가 테스트하지 못하고 멈춰요. <Link to={`${TESTS_PATH}/settings`}>빠른 설정으로 채우기</Link>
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

function WorkflowFix({ check }: { check: WorkflowCheck }): string | JSX.Element {
  const { file }: WorkflowInfo = check.workflow;
  if (check.state === WorkflowState.MISSING) {
    return (
      <>
        이 경로에 파일을 넣으면 돼요. <NewTabLink href={`${ENGINE_REPOSITORY_URL}/blob/main/template/.github/workflows/${file}`}>넣을 파일 보기</NewTabLink>
      </>
    );
  }
  if (file === EngineWorkflow.DISPATCH) {
    return "아래 「자동화 켜기」로 켤 수 있어요.";
  }
  return <NewTabLink href={`${REPOSITORY_URL}/actions/workflows/${file}`}>GitHub 에서 켜기</NewTabLink>;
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

function SecretRow({ hasSecret }: { hasSecret: boolean | null }): JSX.Element {
  const name: string = "Claude 로그인 키";
  const path: string = "CLAUDE_CODE_OAUTH_TOKEN";
  if (hasSecret === null) {
    return (
      <CheckRow
        name={name}
        path={path}
        detail={
          <>
            토큰에 Secrets 읽기 권한이 없어요. <Link to={TOKEN_PATH}>토큰 화면</Link>에서 더하면 확인할 수 있어요.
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
          저장소 Secret 에 없어요. 로컬에서 <code>claude setup-token</code> 으로 만든 값을 이 이름으로 넣어 주세요. 조직 Secret 으로 넣었다면 괜찮아요.{" "}
          <NewTabLink href={`${REPOSITORY_URL}/settings/secrets/actions`}>GitHub 에서 넣기</NewTabLink>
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

function CheckRow({ name, path, detail, isOptional = false, tone, label }: CheckRowProps): JSX.Element {
  const isOk: boolean = tone === StatusTone.OK;
  return (
    <li>
      <span className={styles.checkName}>
        <strong>{name}</strong>
        {isOptional ? <span className={styles.optional}>선택</span> : <></>}
        {!isOk && path !== undefined ? <span className={styles.code}>{path}</span> : <></>}
        {!isOk ? <span className={styles.checkDetail}>{detail}</span> : <></>}
      </span>
      <StatusBadge tone={tone} label={label} />
    </li>
  );
}

function NewTabLink({ href, children }: { href: string; children: ReactNode }): JSX.Element {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children}
      <span className={baseStyles.srOnly}> (새 탭)</span>
    </a>
  );
}

function findState(checks: readonly WorkflowCheck[], file: EngineWorkflow): WorkflowState {
  const found: WorkflowCheck | undefined = checks.find((check: WorkflowCheck): boolean => check.workflow.file === file);
  return found === undefined ? WorkflowState.MISSING : found.state;
}

function findEmptyTesterLabels(checks: readonly WorkflowCheck[], values: Record<string, string> | undefined): string[] {
  if (values === undefined) {
    return [];
  }
  if (findState(checks, EngineWorkflow.TEST) !== WorkflowState.ON) {
    return [];
  }
  return getMissingLabels(values);
}
