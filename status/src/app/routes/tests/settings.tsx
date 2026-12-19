import type { JSX } from "react";

import { Section } from "@/components/ui/section";
import { SettingsForm } from "@/features/settings/components/settings-form";
import { TEST_CAPTURE_FIELD, TEST_COMMAND_FIELDS } from "@/features/settings/utils/test-fields";
import styles from "@styles/app/routes/tests/tests.module.css";

export function TestSettingsRoute(): JSX.Element {
  return (
    <div className={`${styles.page} ${styles.narrow}`}>
      <SettingsForm
        title="테스터"
        description="테스터가 PR 을 검사할 때 돌리는 명령, 고쳐도 되는 경로, 화면 캡처를 모을 폴더를 정해요."
        fields={[...TEST_COMMAND_FIELDS, TEST_CAPTURE_FIELD]}
      />
      <Section title="브라우저로 화면을 검사하려면" description="E2E 테스트는 검사 명령에 Playwright 를 넣어요. 예를 들면 이렇게 적어요.">
        <pre className={styles.command}>{"npm ci && npx playwright install --with-deps chromium && npx playwright test"}</pre>
        <p className={styles.body}>
          <code>playwright.config.ts</code> 의 <code>use.screenshot</code> 을 <code>"on"</code> 으로 두고 <code>outputDir</code> 을 캡처 폴더와 같게 하면,
          테스트마다 남은 그림을 캡처 탭에서 봐요.
        </p>
      </Section>
    </div>
  );
}
