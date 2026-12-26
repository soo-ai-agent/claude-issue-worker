import type { JSX } from "react";
import { type Params, useParams } from "react-router-dom";

import { IssueBody } from "@/features/dashboard/components/issue/issue-body";

export function IssueBodyRoute(): JSX.Element {
  const params: Readonly<Params<string>> = useParams();
  // 주소의 조각은 늘 문자열로 들어온다. 이슈를 읽는 일은 탭 조각이 맡는다
  return <IssueBody issueNumber={Number(params.issueNumber)} />;
}
