import type { UseQueryResult } from "@tanstack/react-query";

import { useGetLogRuns } from "@/features/logs/hooks/use-get-log-runs";
import { useGetLogText } from "@/features/logs/hooks/use-get-log-text";
import { type LogIssues, useLogIssues } from "@/features/logs/hooks/use-log-issues";
import type { LogHeader } from "@/features/logs/types/log-header";
import type { LogRowTarget } from "@/features/logs/types/log-row-target";
import { parseHeader, parseTarget } from "@/features/logs/utils/logs";
import { baseIssueOf } from "@/features/logs/utils/base-issue";
import { parseRunTarget } from "@/features/logs/utils/log-target";
import { logPathOf } from "@/lib/github/logs";
import type { WorkflowRun } from "@/types/github/workflow-run";
import type { LogFile } from "@/types/log-file";
import { type RunStatus, statusOfRun } from "@/utils/run-status";

/** 로그 제목 아래 한 줄에 그릴 값입니다. 모르는 값은 null 이나 빈 글이고, 화면은 그 칸을 건너뛰어요. */
export interface LogMetaLineView {
  // 기반 이슈 번호와 보드에서 읽은 제목
  readonly issue: number | null;
  readonly issueTitle: string | null;
  // 대상. 기반 이슈와 같은 이슈면 두 번 그리지 않게 null
  readonly target: LogRowTarget | null;
  readonly status: RunStatus | null;
  // 시작, 끝 시각(ISO). 모르면 빈 글
  readonly started: string;
  readonly finished: string;
}

/** .log 를 못 읽었으면 실행 이름에서 읽은 대상만 있어요. 읽는 중·오류는 실행 로그 탭이 알려요. */
export function useLogMetaLine(file: LogFile): LogMetaLineView {
  const textQuery: UseQueryResult<string, Error> = useGetLogText(logPathOf(file, "log"));
  const runsQuery: UseQueryResult<Map<number, WorkflowRun>, Error> = useGetLogRuns();
  const issues: LogIssues = useLogIssues();

  const header: LogHeader | null = textQuery.data === undefined ? null : parseHeader(textQuery.data);
  const run: WorkflowRun | null = runsQuery.data?.get(file.runId) ?? null;
  // 목록과 같이 머리말이 먼저, 없으면 실행 이름에서 읽어요. 대화로 작업은 실행 이름에만 있어요
  const target: LogRowTarget | null = parseTarget(header?.target ?? null) ?? (run === null ? null : parseRunTarget(run.display_title));
  // PR 로 돈 테스터·리뷰어도 어느 이슈의 일인지 먼저 보여 줘요
  const issue: number | null = baseIssueOf(header, target, issues.issueOfPull);
  return {
    issue: issue,
    issueTitle: issue === null ? null : issues.titleOf(issue),
    target: target === null || (target.kind === "issue" && issue !== null) ? null : target,
    status: header === null || header.status === "" ? null : statusOfRun({ status: "completed", conclusion: header.status }),
    started: header?.started ?? "",
    finished: header?.finished ?? "",
  };
}
