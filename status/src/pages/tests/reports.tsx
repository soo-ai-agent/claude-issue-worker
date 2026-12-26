import type { JSX } from "react";

import { commentTitle } from "@/features/dashboard/utils/comment-title";
import { TestReports } from "@/features/tests/components/test-reports";

// 보고 첫 줄을 읽기 쉽게 고치는 함수는 이슈 기능의 것이다. 두 feature 는 화면이 props 로 잇는다
export function TestReportsRoute(): JSX.Element {
  return <TestReports titleOf={commentTitle} />;
}
