import type { JSX } from "react";
import { type Params, useParams } from "react-router-dom";

import { IssuePlan } from "@/features/dashboard/components/issue/issue-plan";

export function IssuePlanRoute(): JSX.Element {
  const params: Readonly<Params<string>> = useParams();
  return <IssuePlan issueNumber={Number(params.issueNumber)} />;
}
