import type { JSX } from "react";
import type { LogFile } from "@/types/log-file";
import type { LogList } from "@/types/log-list";
import { type UseQueryResult } from "@tanstack/react-query";
import { Link, useParams, useSearchParams, type Params } from "react-router";

import { SubMenu, type SubMenuItem } from "@/components/layouts/sub-menu";
import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { QueryLoading } from "@/components/query/query-loading";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon, IconName } from "@/components/ui/icon";
import { LOGS_PATH } from "@/config/paths";
import { ClaudeLog } from "@/features/logs/components/log-viewer/claude-log";
import { LogMetaLine } from "@/features/logs/components/log-viewer/log-meta-line";
import { LogSummaryCard } from "@/features/logs/components/log-viewer/log-summary-card";
import { RunLog } from "@/features/logs/components/log-viewer/run-log";
import styles from "@/features/logs/components/logs.module.css";
import { parseRunKey, type RunKey } from "@/features/logs/utils/logs";
import { makeNextSearch } from "@/features/logs/utils/next-search";
import { getRoleName } from "@/features/logs/utils/role-name";
import { PageContainer } from "@/components/layouts/page-container";
import baseStyles from "@/components/ui/base.module.css";
import { ButtonLink } from "@/components/ui/button-link";
import { useGetLogFiles } from "@/hooks/use-get-log-files";

export function LogViewerRoute(): JSX.Element {
  return (
    <PageContainer>
      <LogViewerContent />
    </PageContainer>
  );
}

function LogViewerContent(): JSX.Element {
  const params: Readonly<Params<string>> = useParams();
  const [searchParams] = useSearchParams();
  const logsQuery: UseQueryResult<LogList, Error> = useGetLogFiles();

  if (logsQuery.isPending) {
    return <QueryLoading />;
  }
  if (logsQuery.isLoadingError) {
    return <QueryErrorNotice error={logsQuery.error} />;
  }

  const runKey: RunKey | null = parseRunKey(params.run ?? "");
  const file: LogFile | undefined = logsQuery.data.files.find((found: LogFile): boolean => found.role === params.role && found.runId === runKey?.runId && found.attempt === runKey.attempt);
  if (file === undefined) {
    return <NoLog />;
  }

  const listSearch: string | null = searchParams.get("back");
  // 주소에서 읽은 값이 로그 목록 밖의 주소가 되지 않게, 조건으로 읽어 다시 적는다
  const backParams: URLSearchParams = new URLSearchParams(listSearch ?? { role: file.role });

  const isClaudeView: boolean = file.hasJsonl && searchParams.get("view") === "claude";
  const tabs: SubMenuItem[] = [
    {
      to: makeNextSearch(searchParams, "view", null),
      label: "실행 로그",
      isActive: (): boolean => !isClaudeView,
    },
  ];
  if (file.hasJsonl) {
    tabs.push({
      to: makeNextSearch(searchParams, "view", "claude"),
      label: "Claude 대화",
      isActive: (): boolean => isClaudeView,
    });
  }

  return (
    <section>
      <div className={styles.titleRow}>
        <BackLink to={`${LOGS_PATH}?${backParams.toString()}`} />
        <h2>{getRoleName(file.role)} 로그</h2>
        <span className={baseStyles.dataMuted}>실행 {file.runId}</span>
      </div>
      <LogMetaLine file={file} />
      <LogSummaryCard file={file} />
      <SubMenu items={tabs} label="로그 종류" level={2} />
      {isClaudeView ? <ClaudeLog file={file} /> : <RunLog file={file} />}
    </section>
  );
}

function BackLink({ to }: { to: string }): JSX.Element {
  return (
    <Link className={styles.back} to={to} aria-label="로그 목록으로">
      <Icon name={IconName.ARROW_LEFT} />
    </Link>
  );
}

function NoLog(): JSX.Element {
  return (
    <section>
      <div className={styles.titleRow}>
        <BackLink to={LOGS_PATH} />
        <h2>로그</h2>
      </div>
      <EmptyState
        title="이 실행의 로그가 없어요."
        action={
          <ButtonLink data-variant="primary" to={LOGS_PATH}>
            로그 목록으로
          </ButtonLink>
        }
      />
    </section>
  );
}
