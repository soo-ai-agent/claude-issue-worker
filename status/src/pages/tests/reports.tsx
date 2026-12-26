import type { JSX } from "react";

import { makeCommentTitle } from "@/features/dashboard/utils/comment-title";
import { TestReports } from "@/features/tests/components/test-reports";

export function TestReportsRoute(): JSX.Element {
  return <TestReports makeTitle={makeCommentTitle} />;
}
