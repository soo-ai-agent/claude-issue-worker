import { makeCommentTitle } from "@/features/dashboard/utils/comment-title";
import { TestReports } from "@/features/tests/components/test-reports";

export function TestReportsRoute() {
  return <TestReports makeTitle={makeCommentTitle} />;
}
