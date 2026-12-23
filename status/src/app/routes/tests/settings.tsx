import type { UseQueryResult } from "@tanstack/react-query";
import type { JSX, ReactNode } from "react";
import { Link } from "react-router-dom";

import type { SettingsFile } from "@/api/settings";
import { SETTINGS_SYSTEM_PATH } from "@/config/dashboard";
import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import { useGetSettings } from "@/features/settings/hooks/use-get-settings";
import { SettingsForm } from "@/features/settings/components/settings-form";
import { TEST_CAPTURE_FIELD, TEST_COMMAND_FIELDS } from "@/features/settings/utils/test-fields";
import { QuickSetup } from "@/features/tests/components/quick-setup";
import { TesterSettingsMeaning } from "@/features/tests/components/tester-settings-meaning";
import { useGetRepoSurvey } from "@/features/tests/hooks/use-get-repo-survey";
import { type RepoSurvey, TESTER_SETTING_ROWS, type TesterValues } from "@/features/tests/utils/tester-setup";
import type { QuickSetupForm } from "@/types/quick-setup-form";
import { StatusTone } from "@/types/status-tone";
import styles from "@styles/app/routes/tests/tests.module.css";

// 테스터를 돌리는 워크플로 파일. 엔진이 이 이름으로 부른다
const TEST_WORKFLOW_FILE: string = ".github/workflows/claude-test.yml";
// 엔진 저장소에 있는 그 파일의 원본
const TEST_WORKFLOW_URL: string = `https://github.com/soo-ai-agent/claude-issue-worker/blob/main/template/${TEST_WORKFLOW_FILE}`;

/** 화면 머리의 한 줄. 테스터가 지금 도는지, 안 돈다면 무엇이 비었는지 알려 줘요 */
function TesterStatus(): JSX.Element | null {
  const settingsQuery: UseQueryResult<SettingsFile, Error> = useGetSettings();
  const surveyQuery: UseQueryResult<RepoSurvey | null, Error> = useGetRepoSurvey();
  if (!settingsQuery.isSuccess) {
    return null;
  }
  const missing: string[] = TESTER_SETTING_ROWS
    .filter(([name, , isRequired]: readonly [keyof TesterValues, string, boolean]) => isRequired && !settingsQuery.data.values[name])
    .map(([, label]: readonly [keyof TesterValues, string, boolean]) => label);
  // 파일 목록을 읽었을 때만 워크플로 파일이 없다고 말한다
  const hasNoWorkflow: boolean = surveyQuery.data !== null && surveyQuery.data !== undefined && !surveyQuery.data.paths.includes(TEST_WORKFLOW_FILE);
  let reason: ReactNode = "PR 이 올라오면 리뷰 전에 테스터가 먼저 확인해요.";
  if (missing.length > 0) {
    reason = `${missing.join("과 ")}${missing[missing.length - 1] === "테스트 경로" ? "가" : "이"} 비어 있어요. 아래 「빠른 설정」으로 채울 수 있어요.`;
  }
  if (hasNoWorkflow) {
    reason = (
      <>
        {missing.length > 0 ? "켜려면 두 가지가 필요해요." : null}
        {missing.length > 0 ? " ① 아래 「빠른 설정」으로 값을 채워 저장해요. ②" : " 값은 다 적혀 있고, 남은 것은"}
        {" "}테스터를 돌리는 파일(<code>claude-test.yml</code>)을 이 저장소의 <code>.github/workflows</code> 폴더에 넣어요.{" "}
        <a href={TEST_WORKFLOW_URL} target="_blank" rel="noreferrer">넣을 파일 보기</a>
        {" · "}
        <Link to={SETTINGS_SYSTEM_PATH}>무엇이 빠졌는지 점검하기</Link>
      </>
    );
  }
  const isOn: boolean = missing.length === 0 && !hasNoWorkflow;
  return (
    <p className={`${styles.headline} ${styles.body}`} role="status">
      <StatusBadge tone={isOn ? StatusTone.OK : StatusTone.WAITING} label={isOn ? "테스터가 켜져 있어요" : "테스터가 꺼져 있어요"} />
      <span>{reason}</span>
    </p>
  );
}

/** 저장된 설정이 무엇을 하는지 쉬운 말로 풀어 보여 줘요. 위 칸을 고치는 중인 값이 아니라 저장된 값이에요 */
function SavedMeaning(): JSX.Element | null {
  const settingsQuery: UseQueryResult<SettingsFile, Error> = useGetSettings();
  if (!settingsQuery.isSuccess) {
    return null;
  }
  return (
    <Section title="지금 설정이 하는 일" description="저장된 설정을 쉬운 말로 풀어 쓴 거예요. 위 칸을 고쳐 저장하면 여기도 바뀌어요.">
      <TesterSettingsMeaning values={settingsQuery.data.values} />
    </Section>
  );
}

export function TestSettingsRoute(): JSX.Element {
  return (
    <div className={`${styles.page} ${styles.narrow}`}>
      <TesterStatus />
      <SettingsForm
        title="테스터"
        description="테스터는 일꾼이 만든 코드가 제대로 도는지 확인해요. 아래 칸은 직접 고치고 싶을 때만 써요."
        fields={[...TEST_COMMAND_FIELDS, TEST_CAPTURE_FIELD]}
        quickSetup={(form: QuickSetupForm): JSX.Element => <QuickSetup form={form} />}
      />
      <SavedMeaning />
      <details className={`${styles.body} ${styles.devNote}`}>
        <summary>개발자용: 화면 테스트(Playwright)를 직접 설정하려면</summary>
        <p className={styles.body}>
          위 「빠른 설정」에서 화면 테스트를 고르면 아래 값이 채워져요. 직접 적는다면 검사 명령은 이렇게 써요.
        </p>
        <pre className={styles.command}>{"npm ci && npx playwright install --with-deps chromium && npx playwright test"}</pre>
        <p className={styles.body}>
          <code>playwright.config.ts</code> 의 <code>use.screenshot</code> 을 <code>"on"</code> 으로 두고 <code>outputDir</code> 을 캡처 폴더와 같게 하면,
          테스트마다 남은 그림을 캡처 탭에서 봐요.
        </p>
      </details>
    </div>
  );
}
