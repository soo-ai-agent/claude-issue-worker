import type { UseMutationResult, UseQueryResult } from "@tanstack/react-query";
import { type ChangeEvent, type JSX, useState } from "react";

import type { Bundle, GitHubTest, InstallCheck } from "@/api/setup";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { StatusBadge } from "@/components/ui/status-badge";
import { type ChangeAutomation, useChangeAutomation } from "@/features/dashboard/hooks/use-change-automation";
import { useGetInstallCheck } from "@/features/settings/hooks/use-get-install-check";
import { useImportBundle } from "@/features/settings/hooks/use-import-bundle";
import { useExportBundle } from "@/features/settings/hooks/use-export-bundle";
import { useTestGitHub } from "@/features/settings/hooks/use-test-github";
import { checkBundle } from "@/features/settings/utils/bundle-check";
import type { Workflow } from "@/types/github";
import { StatusTone } from "@/types/status-tone";
import styles from "@styles/app/routes/settings/settings.module.css";

// [파일, 하는 일, 없으면 엔진이 못 도는지]
const WORKFLOWS: readonly (readonly [string, string, boolean])[] = [
  ["claude-dispatch.yml", "착수·정리·지켜보기", true],
  ["claude-work.yml", "일꾼", true],
  ["claude-review.yml", "리뷰어", true],
  ["claude-test.yml", "테스터 (선택)", false],
  ["claude-workspace.yml", "작업 공간 (선택)", false],
  ["claude-eval.yml", "스킬 채점 (선택)", false],
];

function CheckRow({ name, path, tone, label }: { name: string; path?: string; tone: StatusTone; label: string }): JSX.Element {
  return (
    <li>
      <span className={styles.checkName}>
        <strong>{name}</strong>
        {path === undefined ? null : <span className={styles.code}>{path}</span>}
      </span>
      <StatusBadge tone={tone} label={label} />
    </li>
  );
}

function workflowRow(workflows: readonly Workflow[], [file, role, isRequired]: readonly [string, string, boolean]): JSX.Element {
  const found: Workflow | undefined = workflows.find((workflow: Workflow) => workflow.path.endsWith(`/${file}`));
  const path: string = `.github/workflows/${file}`;
  if (found === undefined) {
    return <CheckRow key={file} name={role} path={path} tone={isRequired ? StatusTone.FAILED : StatusTone.DONE} label="없음" />;
  }
  if (found.state !== "active") {
    return <CheckRow key={file} name={role} path={path} tone={StatusTone.WAITING} label="꺼짐" />;
  }
  return <CheckRow key={file} name={role} path={path} tone={StatusTone.RUNNING} label="있음" />;
}

function InstallCard(): JSX.Element {
  const installQuery: UseQueryResult<InstallCheck, Error> = useGetInstallCheck();
  const automation: ChangeAutomation = useChangeAutomation();
  if (installQuery.isPending) {
    return <QueryLoading />;
  }
  if (installQuery.isLoadingError) {
    return <QueryErrorNotice error={installQuery.error} />;
  }
  const check: InstallCheck = installQuery.data;
  return (
    <section className={styles.card}>
      <h3>설치 점검</h3>
      <ul className={styles.checks}>
        {WORKFLOWS.map((workflow: readonly [string, string, boolean]) => workflowRow(check.workflows, workflow))}
        <CheckRow
          name="설정 파일"
          path=".github/claude.yml"
          tone={check.hasSettings ? StatusTone.RUNNING : StatusTone.DONE}
          label={check.hasSettings ? "있음" : "없음 (기본값으로 돌아요)"}
        />
        <CheckRow
          name="claude 라벨"
          tone={check.hasLabel ? StatusTone.RUNNING : StatusTone.WAITING}
          label={check.hasLabel ? "있음" : "없음"}
        />
        <CheckRow
          name="Secret"
          path="CLAUDE_CODE_OAUTH_TOKEN"
          tone={check.hasSecret === null ? StatusTone.DONE : check.hasSecret ? StatusTone.RUNNING : StatusTone.WAITING}
          label={check.hasSecret === null
            ? "확인 못 함 (토큰에 Secrets 읽기 권한 필요)"
            : check.hasSecret ? "있음" : "저장소 secret 에 없음 (조직 secret 이면 정상일 수 있어요)"}
        />
      </ul>
      <div className={styles.row}>
        <button type="button" onClick={(): void => void installQuery.refetch()}>다시 점검</button>
        <button type="button" data-variant="primary" disabled={automation.enable.isPending} onClick={(): void => automation.enable.mutate()}>
          엔진 재시작
        </button>
        <span role="status">{automation.enable.isSuccess ? "착수를 켜고 한 번 띄웠어요." : null}</span>
      </div>
      <p className={styles.description}>재시작은 착수 워크플로를 켜고 바로 한 번 띄워요. 멈춘 실행과 기다리는 이슈를 다시 살펴요.</p>
      {automation.enable.isError ? <QueryErrorNotice error={automation.enable.error} /> : null}
    </section>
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
  const importing: UseMutationResult<void, Error, Bundle> = useImportBundle();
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
      setReadError("JSON 으로 읽지 못했어요.");
    }
  }

  return (
    <section className={styles.card}>
      <h3>구성 묶음</h3>
      <p className={styles.intro}>.github/claude.yml 과 .mcp.json 을 파일 하나로 내려받거나, 다른 저장소의 묶음을 가져와요.</p>
      <div className={styles.row}>
        <button
          type="button"
          disabled={exporting.isPending}
          onClick={(): void => exporting.mutate(undefined, { onSuccess: download })}
        >
          내려받기
        </button>
        <label className="button">
          가져오기
          <input className="sr-only" type="file" accept="application/json" onChange={(event): void => void readFile(event)} />
        </label>
        <span role="status">{importing.isSuccess ? "가져온 파일을 커밋했어요." : null}</span>
      </div>
      {readError === null ? null : <p role="alert">{readError}</p>}
      {exporting.isError ? <QueryErrorNotice error={exporting.error} /> : null}
      {importing.isError ? <QueryErrorNotice error={importing.error} /> : null}
      {pending === null
        ? null
        : (
          <ConfirmDialog
            title="구성 묶음을 가져올까요?"
            confirmLabel="가져오기"
            isPending={importing.isPending}
            onConfirm={(): void => importing.mutate(pending, { onSettled: (): void => setPending(null) })}
            onClose={(): void => setPending(null)}
          >
            <p>{pending.repository} 의 묶음이에요. 묶음에 든 파일이 지금 저장소의 파일을 덮어써요.</p>
          </ConfirmDialog>
        )}
    </section>
  );
}

function ConnectionCard(): JSX.Element {
  const test: UseMutationResult<GitHubTest, Error, void> = useTestGitHub();
  return (
    <section className={styles.card}>
      <h3>연동 상태</h3>
      <ul className={styles.checks}>
        <li>
          <span className={styles.checkName}><strong>GitHub</strong> <span className={styles.description}>이 브라우저의 토큰</span></span>
          {test.isIdle ? <StatusBadge tone={StatusTone.DONE} label="테스트 전" /> : null}
          {test.isPending ? <StatusBadge tone={StatusTone.WAITING} label="확인 중" /> : null}
          {test.isSuccess
            ? <StatusBadge tone={StatusTone.RUNNING} label={test.data.repository.permissions?.push ? "계정 권한: 쓰기 가능" : "계정 권한: 읽기만"} />
            : null}
          {test.isError ? <StatusBadge tone={StatusTone.FAILED} label="실패" /> : null}
        </li>
        <li>
          <span className={styles.checkName}>
            <strong>Claude Code</strong>
            <span className={styles.code}>CLAUDE_CODE_OAUTH_TOKEN</span>
          </span>
          <span className={styles.description}>위 설치 점검의 Secret 줄을 봐요</span>
        </li>
      </ul>
      <div className={styles.row}>
        <button type="button" disabled={test.isPending} onClick={(): void => test.mutate()}>연결 테스트</button>
        <span role="status">
          {test.isSuccess ? `${test.data.repository.full_name} 에 닿았어요. 남은 요청 ${test.data.remaining}/${test.data.limit}` : null}
        </span>
      </div>
      <p>배지는 토큰 주인 계정의 저장소 권한이에요. 토큰에 준 권한은 따로 확인해 주세요.</p>
      {test.isError ? <QueryErrorNotice error={test.error} /> : null}
    </section>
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
