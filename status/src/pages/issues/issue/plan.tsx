import { useParams } from "react-router-dom";

import { IssuePlan } from "@/features/dashboard/components/issue/issue-plan";

export function IssuePlanRoute() {
  const params = useParams();
  return <IssuePlan issueNumber={Number(params.issueNumber)} />;
}
