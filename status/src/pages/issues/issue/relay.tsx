import type { JSX } from "react";
import { type Params, useParams } from "react-router-dom";

import { IssueRelay } from "@/features/dashboard/components/issue/issue-relay";
import type { LogFinder } from "@/features/dashboard/types/log-finder";
import { latestLogByRun, runIdOf } from "@/features/logs/utils/logs";

// 로그를 실행과 짝짓는 계산은 logs 기능의 것이다. 역할별 기록(dashboard)에는 화면이 이어 준다
const LOG_FINDER: LogFinder = { latestLogByRun: latestLogByRun, runIdOf: runIdOf };

export function IssueRelayRoute(): JSX.Element {
  const params: Readonly<Params<string>> = useParams();
  return <IssueRelay issueNumber={Number(params.issueNumber)} logFinder={LOG_FINDER} />;
}
