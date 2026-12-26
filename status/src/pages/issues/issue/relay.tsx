import type { JSX } from "react";
import { type Params, useParams } from "react-router-dom";

import { IssueRelay } from "@/features/dashboard/components/issue/issue-relay";
import type { LogFinder } from "@/features/dashboard/types/log-finder";
import { makeLatestLogMap, readRunId } from "@/features/logs/utils/logs";

const LOG_FINDER: LogFinder = { getLatestLogByRun: makeLatestLogMap, findRunIdInText: readRunId };

export function IssueRelayRoute(): JSX.Element {
  const params: Readonly<Params<string>> = useParams();
  return <IssueRelay issueNumber={Number(params.issueNumber)} logFinder={LOG_FINDER} />;
}
