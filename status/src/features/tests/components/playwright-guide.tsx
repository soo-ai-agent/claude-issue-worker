import type { JSX } from "react";

import styles from "./tests.module.css";

/** 화면 테스트(Playwright)를 직접 설정하려는 개발자에게 보이는 접힌 안내입니다. */
export function PlaywrightGuide(): JSX.Element {
  return (
    <details className={`${styles.body} ${styles.devNote}`}>
      <summary>개발자용: 화면 테스트(Playwright)를 직접 설정하려면</summary>
      <p className={styles.body}>검사 명령은 이렇게 써요.</p>
      <pre className={styles.command}>{"npm ci && npx playwright install --with-deps chromium && npx playwright test"}</pre>
      <p className={styles.body}>
        <code>playwright.config.ts</code> 의 <code>use.screenshot</code> 을 <code>"on"</code> 으로 두고 <code>outputDir</code> 을 캡처 폴더와 같게 하면,
        테스트마다 남은 그림을 캡처 탭에서 봐요.
      </p>
    </details>
  );
}
