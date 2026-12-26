import type { JSX } from "react";

import styles from "./settings.module.css";

/** 이슈가 PR 이 되기까지 엔진이 하는 일을 차례로 알려 줍니다. */
export function AutomationFlow(): JSX.Element {
  return (
    <section className={styles.note} aria-labelledby="settings-automation-flow">
      <h3 id="settings-automation-flow">이슈가 PR 이 되기까지</h3>
      <ol className={styles.flow}>
        <li><strong>계획</strong> 일꾼이 계획을 세워 이슈에 코멘트로 남겨요.</li>
        <li><strong>구현</strong> 사람을 기다리지 않고 바로 코드를 고쳐요.</li>
        <li><strong>리뷰·테스트</strong> 문제가 있으면 정한 횟수까지 다시 고쳐요.</li>
        <li><strong>PR 뒤</strong> CI 를 지켜보고, 관문을 지나면 병합해요.</li>
      </ol>
      <p>계획이 생각과 다르면 이슈에 코멘트로 알려 주세요. 다음 차례에 반영해요.</p>
    </section>
  );
}
