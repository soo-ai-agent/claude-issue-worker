import type { JSX } from "react";
import { type Params, useParams } from "react-router-dom";

import { LogViewer } from "@/features/logs/components/log-viewer/log-viewer";
import type { ClaudeLogBody } from "@/features/logs/types/claude-log-body";
import { LogBody } from "@/features/workspace/components/full-log-view";

function renderClaudeBody(body: ClaudeLogBody): JSX.Element {
  return <LogBody text={body.text} limit={body.limit} compact={body.compact} wrap={body.wrap} />;
}

export function LogViewerRoute(): JSX.Element {
  const params: Readonly<Params<string>> = useParams();
  return <LogViewer role={params.role ?? ""} runKey={params.run ?? ""} renderClaudeBody={renderClaudeBody} />;
}
