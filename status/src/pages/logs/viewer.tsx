// 실행 한 번의 로그를 보여 주는 화면. 주소의 예: /logs/work/50753379357-1
import { useQuery } from "@tanstack/react-query";
import { Link, useLocation, useParams, useSearchParams } from "react-router-dom";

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
import { parseRunKey } from "@/features/logs/utils/logs";
import { makeNextSearch } from "@/features/logs/utils/next-search";
import { getRoleName } from "@/features/logs/utils/role-name";
import { logFilesOptions } from "@/lib/github/logs";

export function LogViewerRoute() {
  const params = useParams();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const logsQuery = useQuery(logFilesOptions());

  if (logsQuery.isPending) {
    return <QueryLoading />;
  }
  if (logsQuery.isLoadingError) {
    return <QueryErrorNotice error={logsQuery.error} />;
  }

  const runKey = parseRunKey(params.run ?? "");
  const file = logsQuery.data.files.find(
    (found) =>
      found.role === params.role &&
      found.runId === runKey?.runId &&
      found.attempt === runKey.attempt,
  );
  if (file === undefined) {
    return <NoLog />;
  }

  // 로그 목록에서 왔으면 그때 거른 조건으로 돌아간다. 다른 곳에서 왔으면 이 역할의 목록으로 간다.
  // 목록은 조건을 state 로 실어 보내는데, 탭을 바꾼 뒤에는 state 가 없어 주소의 back 에서 읽는다
  const stateSearch: unknown = location.state?.listSearch;
  const listSearch = typeof stateSearch === "string" ? stateSearch : searchParams.get("back");
  // 주소에서 읽은 값이 로그 목록 밖의 주소가 되지 않게, 조건으로 읽어 다시 적는다. 예: target=issue%2317
  const backParams = new URLSearchParams(listSearch ?? { role: file.role });

  // 탭 링크는 state 를 싣지 못한다. 돌아갈 목록의 조건을 주소에 적어 탭을 바꿔도 남게 한다
  const tabParams = new URLSearchParams(searchParams);
  if (listSearch !== null) {
    tabParams.set("back", listSearch);
  }
  // Claude 와 주고받은 기록(.jsonl)이 있을 때만 그 탭을 보인다
  const isClaudeView = file.hasJsonl && searchParams.get("view") === "claude";
  const tabs: SubMenuItem[] = [
    {
      to: makeNextSearch(tabParams, "view", null),
      label: "실행 로그",
      isActive: () => !isClaudeView,
    },
  ];
  if (file.hasJsonl) {
    tabs.push({
      to: makeNextSearch(tabParams, "view", "claude"),
      label: "Claude 대화",
      isActive: () => isClaudeView,
    });
  }

  return (
    <section>
      <div className={styles.titleRow}>
        <BackLink to={`${LOGS_PATH}?${backParams.toString()}`} />
        <h2>{getRoleName(file.role)} 로그</h2>
        <span className="data-muted">실행 {file.runId}</span>
      </div>
      <LogMetaLine file={file} />
      <LogSummaryCard file={file} />
      <SubMenu items={tabs} label="로그 종류" level={2} />
      {isClaudeView ? <ClaudeLog file={file} /> : <RunLog file={file} />}
    </section>
  );
}

function BackLink({ to }: { to: string }) {
  return (
    <Link className={styles.back} to={to} aria-label="로그 목록으로">
      <Icon name={IconName.ARROW_LEFT} />
    </Link>
  );
}

function NoLog() {
  return (
    <section>
      <div className={styles.titleRow}>
        <BackLink to={LOGS_PATH} />
        <h2>로그</h2>
      </div>
      <EmptyState
        title="이 실행의 로그가 없어요."
        action={
          <Link className="button" data-variant="primary" to={LOGS_PATH}>
            로그 목록으로
          </Link>
        }
      />
    </section>
  );
}
