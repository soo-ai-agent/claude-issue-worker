import type { JSX } from "react";

import { commentTitle } from "@/features/dashboard/utils/comment-title";
import { TestReports } from "@/features/tests/components/test-reports";

export function TestReportsRoute(): JSX.Element {
  return <TestReports titleOf={commentTitle} />;
}
