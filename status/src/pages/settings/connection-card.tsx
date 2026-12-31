import type { JSX } from "react";
import { type UseQueryResult } from "@tanstack/react-query";
import { Link } from "react-router";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import { TOKEN_PATH } from "@/config/paths";
import styles from "@/features/settings/components/settings.module.css";
import { type GitHubTest } from "@/lib/github/setup";
import { StatusTone } from "@/types/status-tone";
import baseStyles from "@/components/ui/base.module.css";
import { useGetGithubTest } from "@/hooks/use-get-github-test";

export function ConnectionCard(): JSX.Element {
  const testQuery: UseQueryResult<GitHubTest, Error> = useGetGithubTest();
  // 오프라인이면 요청이 멈춰 isFetching 이 false 라서 fetchStatus 로 본다
  const isChecking: boolean = testQuery.isPending || testQuery.fetchStatus !== "idle";
  const isFailed: boolean = !isChecking && testQuery.isError;
  const isConnected: boolean = !isChecking && testQuery.isSuccess;

  return (
    <Section title="연결 확인">
      <ul className={styles.checks}>
        <li>
          <span className={styles.checkName}>
            <strong>GitHub</strong>
          </span>
          {isChecking ? <StatusBadge tone={StatusTone.WAITING} label="확인 중" /> : <></>}
          {isFailed ? <StatusBadge tone={StatusTone.FAILED} label="연결 안 됨" /> : <></>}
          {isConnected && testQuery.isSuccess ? <StatusBadge tone={StatusTone.OK} label={getConnectedText(testQuery.data)} /> : <></>}
        </li>
      </ul>
      <div className={styles.row}>
        <Button disabled={isChecking} onClick={(): void => void testQuery.refetch()}>
          다시 확인
        </Button>
        <span role="status" className={styles.done}>
          {isConnected && testQuery.isSuccess ? (
            <>
              <span className={baseStyles.data}>{testQuery.data.repository.full_name}</span> 에 닿았어요. 이번 시간에 남은 요청{" "}
              <span className={baseStyles.data}>
                {testQuery.data.remaining.toLocaleString()}/{testQuery.data.limit.toLocaleString()}
              </span>
              회
            </>
          ) : (
            <></>
          )}
        </span>
      </div>
      <p className={styles.description}>
        「쓰기 가능」은 계정의 권한이에요. 토큰에 준 권한은 <Link to={TOKEN_PATH}>토큰 화면</Link>
        에서 확인해 주세요.
      </p>
      {isFailed && testQuery.isError ? <QueryErrorNotice error={testQuery.error} /> : <></>}
    </Section>
  );
}

function getConnectedText(test: GitHubTest): string {
  return test.repository.permissions?.push ? "연결됨 · 쓰기 가능" : "연결됨 · 읽기만";
}
