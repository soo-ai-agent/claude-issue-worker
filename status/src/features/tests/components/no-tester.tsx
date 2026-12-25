import type { JSX } from "react";
import { Link } from "react-router-dom";

import { EmptyState } from "@/components/ui/empty-state";
import { TESTS_PATH } from "@/config/dashboard";

/** 작업 저장소에 claude-test.yml 이 없을 때의 안내입니다. */
export function NoTester(): JSX.Element {
  return (
    <EmptyState
      title="이 저장소는 테스터를 쓰지 않아요."
      description="테스터를 켜면 리뷰 전에 PR 을 테스트로 먼저 확인해요."
      action={<Link className="button" to={`${TESTS_PATH}/settings`}>켜는 법 보기</Link>}
    />
  );
}
