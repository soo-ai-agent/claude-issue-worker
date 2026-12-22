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
        description="테스터는 일꾼이 만든 코드가 제대로 도는지 확인하는 역할이에요. 세 가지를 정해요: 어떻게 확인할지(검사 명령), 테스터가 어디를 고쳐도 되는지(테스트 경로), 화면 사진을 어디에 모을지(캡처 폴더). 앞의 둘은 꼭 적고, 캡처 폴더는 화면 테스트를 쓸 때만 적어요."
        fields={[...TEST_COMMAND_FIELDS, TEST_CAPTURE_FIELD]}
      />
      <Section title="브라우저로 화면을 검사하려면" description="실제 브라우저를 띄워 화면을 눌러 보는 테스트(E2E)를 하려면, 검사 명령에 Playwright 라는 도구를 넣어요. 예를 들면 이렇게 적어요.">
        <pre className={styles.command}>{"npm ci && npx playwright install --with-deps chromium && npx playwright test"}</pre>
        <p className={styles.body}>
          <code>playwright.config.ts</code> 의 <code>use.screenshot</code> 을 <code>"on"</code> 으로 두고 <code>outputDir</code> 을 캡처 폴더와 같게 하면,
          테스트마다 남은 그림을 캡처 탭에서 봐요.
        </p>
      </Section>
    </div>
  );
}
