import type { JSX } from "react";

import styles from "@styles/app/routes/tests/tests.module.css";

/** 작업 저장소에 claude-test.yml 이 없을 때의 안내입니다. */
export function NoTester(): JSX.Element {
  return (
    <div className={styles.notice}>
      <p className={styles.noticeTitle}>이 저장소는 테스터를 쓰지 않아요.</p>
      <p>지금은 일꾼이 PR 을 올리면 리뷰어가 바로 봐요. 테스터를 켜면 리뷰 전에 PR 을 테스트로 먼저 확인해요.</p>
      <p>
        켜려면 엔진의 <code>template/.github/workflows/claude-test.yml</code> 을 작업 저장소의{" "}
        <code>.github/workflows/</code> 에 복사하고, 설정 탭에서 검사 명령과 테스트 경로를 적어요.
      </p>
    </div>
  );
}
