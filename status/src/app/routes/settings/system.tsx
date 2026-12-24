import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";
import { type ChangeEvent, type JSX, type ReactNode, useState } from "react";
import { Link } from "react-router-dom";

import type { Bundle, GitHubTest, InstallCheck } from "@/api/setup";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import { TOKEN_PATH } from "@/config/dashboard";
import { type ChangeAutomation, useChangeAutomation } from "@/features/dashboard/hooks/use-change-automation";
import { useGetInstallCheck } from "@/features/settings/hooks/use-get-install-check";
import { useImportBundle } from "@/features/settings/hooks/use-import-bundle";
import { useExportBundle } from "@/features/settings/hooks/use-export-bundle";
import { useGetGitHubTest } from "@/features/settings/hooks/use-get-github-test";
import { checkBundle } from "@/features/settings/utils/bundle-check";
import type { Workflow } from "@/types/github";
import { StatusTone } from "@/types/status-tone";
import styles from "@styles/app/routes/settings/settings.module.css";

interface WorkflowCheck {
  readonly file: string;
  readonly role: string;
  readonly detail: string;
  // 없으면 엔진이 못 도는지
  readonly isRequired: boolean;
}

const WORKFLOWS: readonly WorkflowCheck[] = [
  { file: "claude-dispatch.yml", role: "착수·정리·지켜보기", detail: "새 이슈를 집어 일을 나눠 주고, PR 뒤 CI 를 지켜봐요.", isRequired: true },
  { file: "claude-work.yml", role: "일꾼", detail: "이슈를 받아 코드를 고치고 PR 을 열어요.", isRequired: true },
  { file: "claude-review.yml", role: "리뷰어", detail: "PR 을 읽고 고칠 점을 짚어요.", isRequired: true },
  { file: "claude-test.yml", role: "테스터", detail: "고친 코드에 테스트를 더하고 돌려 봐요.", isRequired: false },
  { file: "claude-workspace.yml", role: "대화로 작업", detail: "「대화로 작업」 화면에서 사람과 대화하며 일해요.", isRequired: false },
  { file: "claude-eval.yml", role: "스킬 채점", detail: "스킬을 바꾼 PR 의 점수를 매겨요.", isRequired: false },
];

interface CheckRowProps {
  readonly name: string;
  readonly path?: string;
  readonly detail?: ReactNode;
  readonly isOptional?: boolean;
  readonly tone: StatusTone;
  readonly label: string;
}

function CheckRow({ name, path, detail, isOptional = false, tone, label }: CheckRowProps): JSX.Element {
  return (
    <li>
      <span className={styles.checkName}>
        <strong>{name}</strong>
        {isOptional ? <span className={styles.optional}>선택</span> : null}
        {path === undefined ? null : <span className={styles.code}>{path}</span>}
        {detail === undefined ? null : <span className={styles.checkDetail}>{detail}</span>}
      </span>
      <StatusBadge tone={tone} label={label} />
    </li>
  );
}

function workflowRow(workflows: readonly Workflow[], check: WorkflowCheck): JSX.Element {
  const found: Workflow | undefined = workflows.find((workflow: Workflow) => workflow.path.endsWith(`/${check.file}`));
  const common: Omit<CheckRowProps, "tone" | "label"> = {
    name: check.role,
    path: `.github/workflows/${check.file}`,
    detail: check.detail,
    isOptional: !check.isRequired,
  };
  if (found === undefined) {
    return <CheckRow key={check.file} {...common} tone={check.isRequired ? StatusTone.FAILED : StatusTone.IDLE} label="없음" />;
  }
  if (found.state !== "active") {
    return <CheckRow key={check.file} {...common} tone={StatusTone.WAITING} label="꺼짐" />;
  }
  return <CheckRow key={check.file} {...common} tone={StatusTone.OK} label="있음" />;
}

// 꼭 있어야 하는 워크플로 가운데 없거나 꺼진 수
function countMissing(workflows: readonly Workflow[]): number {
  return WORKFLOWS.filter((check: WorkflowCheck) => check.isRequired && !workflows.some(
    (workflow: Workflow) => workflow.path.endsWith(`/${check.file}`) && workflow.state === "active",
  )).length;
}

function InstallCard(): JSX.Element {
  const installQuery: UseQueryResult<InstallCheck, Error> = useGetInstallCheck();
  const automation: ChangeAutomation = useChangeAutomation();
  const [isRestarting, setIsRestarting] = useState<boolean>(false);
  if (installQuery.isPending) {
    return <QueryLoading />;
  }
  if (installQuery.isLoadingError) {
    return <QueryErrorNotice error={installQuery.error} />;
  }
  const check: InstallCheck = installQuery.data;
  const missing: number = countMissing(check.workflows);
  return (
    <Section
      title="설치 점검"
      description="엔진이 돌려면 저장소에 아래 파일과 설정이 있어야 해요. 「선택」은 그 기능을 쓸 때만 있으면 돼요."
      actions={missing > 0
        ? <StatusBadge tone={StatusTone.FAILED} label={`꼭 필요한 워크플로 ${missing}개가 없거나 꺼졌어요`} />
        : check.hasSecret === false
          ? <StatusBadge tone={StatusTone.WAITING} label="워크플로는 다 있어요 · 로그인 키를 확인해 주세요" />
          : check.hasSecret === null
            ? <StatusBadge tone={StatusTone.IDLE} label="워크플로는 다 있어요 · 로그인 키는 확인 못 함" />
            : <StatusBadge tone={StatusTone.OK} label="엔진이 돌 준비가 됐어요" />}
    >
      <ul className={styles.checks}>
        {WORKFLOWS.map((workflow: WorkflowCheck) => workflowRow(check.workflows, workflow))}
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
        <CheckRow
          name="Claude 로그인 키"
          path="CLAUDE_CODE_OAUTH_TOKEN"
          detail={check.hasSecret === null
            ? <>지금 토큰에 Secrets 읽기 권한이 없어 확인하지 못했어요. <Link to={TOKEN_PATH}>토큰 화면</Link>에서 권한을 더하면 확인할 수 있어요.</>
            : check.hasSecret ? "Actions Secret 에 저장돼 있어요." : "저장소 Secret 에 없어요. 조직 Secret 으로 넣었다면 괜찮아요."}
          tone={check.hasSecret === null ? StatusTone.IDLE : check.hasSecret ? StatusTone.OK : StatusTone.WAITING}
          label={check.hasSecret === null ? "확인 못 함" : check.hasSecret ? "있음" : "저장소에 없음"}
        />
      </ul>
      <div className={styles.row}>
        <button type="button" onClick={(): void => void installQuery.refetch()}>다시 점검</button>
        {/* 고칠 게 있을 때만 재시작을 눈에 띄게 한다 */}
        <button
          type="button"
          data-variant={missing > 0 ? "primary" : undefined}
          disabled={automation.enable.isPending}
          onClick={(): void => setIsRestarting(true)}
        >
          {automation.enable.isPending ? "띄우는 중…" : "엔진 재시작"}
        </button>
        <span role="status" className={styles.done}>{automation.enable.isSuccess ? "착수를 켜고 한 번 띄웠어요." : null}</span>
      </div>
      <p className={styles.description}>엔진 재시작은 착수 워크플로를 켜고 바로 한 번 띄워요. 멈춘 실행과 기다리는 이슈를 다시 살펴요.</p>
      {automation.enable.isError ? <QueryErrorNotice error={automation.enable.error} /> : null}
      {isRestarting
        ? (
          <ConfirmDialog
            title="착수 워크플로를 켜고 한 번 띄울까요?"
            confirmLabel="재시작"
            isPending={automation.enable.isPending}
            onConfirm={(): void => automation.enable.mutate(undefined, { onSettled: (): void => setIsRestarting(false) })}
            onClose={(): void => setIsRestarting(false)}
          >
            <p>착수 워크플로가 꺼져 있으면 켜고, 바로 한 번 실행해요. 멈춘 실행과 기다리는 이슈를 다시 살펴요.</p>
          </ConfirmDialog>
        )
        : null}
    </Section>
  );
}

function download(bundle: Bundle): void {
  const url: string = URL.createObjectURL(new Blob([JSON.stringify(bundle, null, 2)], { type: "application/json" }));
  const link: HTMLAnchorElement = document.createElement("a");
  link.href = url;
  link.download = `claude-config-${bundle.repository.replace("/", "-")}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

function BundleCard(): JSX.Element {
  const [pending, setPending] = useState<Bundle | null>(null);
  const [readError, setReadError] = useState<string | null>(null);
  const importing: UseMutationResult<readonly string[], Error, Bundle> = useImportBundle();
  const exporting: UseMutationResult<Bundle, Error, void> = useExportBundle();

  async function readFile(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const file: File | undefined = event.target.files?.[0];
    event.target.value = "";
    if (file === undefined) {
      return;
    }
    try {
      const bundle: Bundle = JSON.parse(await file.text());
      const problem: string | null = checkBundle(bundle);
      setReadError(problem);
      setPending(problem === null ? bundle : null);
    } catch {
      setReadError("파일을 읽지 못했어요. 이 화면에서 내려받은 .json 파일인지 확인해 주세요.");
    }
  }

  return (
    <Section
      title="설정 옮기기"
      description={(
        <>
          설정 파일 <code className={styles.code}>.github/claude.yml</code> 과 MCP 서버 목록 <code className={styles.code}>.mcp.json</code> 을
          파일 하나로 내려받아요. 다른 저장소에서 내려받은 파일을 가져오면 같은 설정을 그대로 쓸 수 있어요.
        </>
      )}
    >
      <div className={styles.row}>
        <button
          type="button"
          disabled={exporting.isPending}
          onClick={(): void => exporting.mutate(undefined, { onSuccess: download })}
        >
          설정 내려받기
        </button>
        <label className="button">
          파일에서 가져오기
          <input className="sr-only" type="file" accept="application/json" onChange={(event): void => void readFile(event)} />
        </label>
        <span role="status" className={styles.done}>
          {importing.isSuccess && importing.data.length > 0 ? "가져온 설정을 커밋했어요." : null}
          {importing.isSuccess && importing.data.length === 0 ? "지금 설정과 같아서 바꾼 것이 없어요." : null}
        </span>
      </div>
      {readError === null ? null : <p className={styles.problem} role="alert">{readError}</p>}
      {exporting.isError ? <QueryErrorNotice error={exporting.error} /> : null}
      {importing.isError ? <QueryErrorNotice error={importing.error} /> : null}
      {pending === null
        ? null
        : (
          <ConfirmDialog
            title="이 설정을 가져올까요?"
            confirmLabel="가져오기"
            isPending={importing.isPending}
            onConfirm={(): void => importing.mutate(pending, { onSettled: (): void => setPending(null) })}
            onClose={(): void => setPending(null)}
          >
            <p><span className="data">{pending.repository}</span> 에서 내려받은 설정이에요. 가져오면 지금 저장소의 설정 파일과 MCP 서버 목록을 덮어써요.</p>
          </ConfirmDialog>
        )}
    </Section>
  );
}

function ConnectionCard(): JSX.Element {
  // 화면을 열면 한 번 확인해 바로 연결 상태를 보여 준다
  const test: UseQueryResult<GitHubTest, Error> = useGetGitHubTest();
  // 다시 확인하는 동안에는 앞의 결과를 가리고 「확인 중」만 보인다. 오프라인이라 요청이 멈춰 있는 동안(paused)도 확인 중이다
  const isChecking: boolean = test.isPending || test.fetchStatus !== "idle";
  return (
    // Claude 로그인 키는 설치 점검의 「Claude 로그인 키」 줄이 한 번만 보여 준다
    <Section title="연결 확인" description="대시보드가 GitHub 에 닿는지 봐요.">
      <ul className={styles.checks}>
        <li>
          <span className={styles.checkName}>
            <strong>GitHub</strong>
            <span className={styles.checkDetail}>이 브라우저에 넣은 토큰으로 저장소를 읽어 봐요.</span>
          </span>
          {isChecking ? <StatusBadge tone={StatusTone.WAITING} label="확인 중" /> : null}
          {!isChecking && test.isSuccess
            ? <StatusBadge tone={StatusTone.OK} label={test.data.repository.permissions?.push ? "연결됨 · 쓰기 가능" : "연결됨 · 읽기만"} />
            : null}
          {!isChecking && test.isError ? <StatusBadge tone={StatusTone.FAILED} label="연결 안 됨" /> : null}
        </li>
      </ul>
      <div className={styles.row}>
        <button type="button" disabled={isChecking} onClick={(): void => void test.refetch()}>다시 확인</button>
        <span role="status" className={styles.done}>
          {!isChecking && test.isSuccess
            ? (
              <>
                <span className="data">{test.data.repository.full_name}</span> 에 닿았어요. 이번 시간에 남은 요청{" "}
                <span className="data">{test.data.remaining.toLocaleString()}/{test.data.limit.toLocaleString()}</span>회
              </>
            )
            : null}
        </span>
      </div>
      <p className={styles.description}>
        연결되면 보이는 「쓰기 가능」은 토큰 주인 계정의 저장소 권한이에요. 토큰 자체에 준 권한은 <Link to={TOKEN_PATH}>토큰 화면</Link>에서 확인해 주세요.
      </p>
      {!isChecking && test.isError ? <QueryErrorNotice error={test.error} /> : null}
    </Section>
  );
}

export function SettingsSystemRoute(): JSX.Element {
  return (
    <>
      <InstallCard />
      <ConnectionCard />
      <BundleCard />
    </>
  );
}
