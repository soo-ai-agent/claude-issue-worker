import type { JSX } from "react";
import { type UseQueryResult } from "@tanstack/react-query";
import { Link } from "react-router";

import { Section } from "@/components/ui/section";
import { StatusBadge } from "@/components/ui/status-badge";
import { ENGINE_REPOSITORY_URL } from "@/config/dashboard";
import { SETTINGS_SYSTEM_PATH } from "@/config/paths";
import { SettingsForm } from "@/features/settings/components/settings-form";
import { TEST_CAPTURE_FIELD, TEST_COMMAND_FIELDS } from "@/features/settings/utils/test-fields";
import meaningStyles from "@/features/tests/components/tester-settings-meaning.module.css";
import styles from "@/features/tests/components/tests.module.css";
import { readCommandSteps, readPathMeanings, type CommandStep, type PathMeaning } from "@/features/tests/utils/setting-meaning";
import { getMissingLabels } from "@/features/tests/utils/tester-settings";
import { type SettingsFile } from "@/lib/github/settings";
import type { RepoSurvey } from "@/types/repo-survey";
import { StatusTone } from "@/types/status-tone";
import baseStyles from "@/components/ui/base.module.css";
import { useGetSettingsFile } from "@/hooks/use-get-settings-file";
import { useGetRepoSurvey } from "@/hooks/use-get-repo-survey";

export function TestSettingsRoute(): JSX.Element {
  return (
    <div className={`${styles.page} ${styles.narrow}`}>
      <TesterStatus />
      <SettingsForm title="테스터" description="아래 칸은 직접 고치고 싶을 때만 써요." fields={[...TEST_COMMAND_FIELDS, TEST_CAPTURE_FIELD]} hasQuickSetup />
      <SavedMeaning />
      <PlaywrightGuide />
    </div>
  );
}

const TEST_WORKFLOW_FILE: string = ".github/workflows/claude-test.yml";
const TEST_WORKFLOW_URL: string = `${ENGINE_REPOSITORY_URL}/blob/main/template/${TEST_WORKFLOW_FILE}`;

function TesterStatus(): JSX.Element {
  const settingsQuery: UseQueryResult<SettingsFile, Error> = useGetSettingsFile();
  const surveyQuery: UseQueryResult<RepoSurvey | null, Error> = useGetRepoSurvey();
  if (settingsQuery.data === undefined) {
    return <></>;
  }
  const missingLabels: string[] = getMissingLabels(settingsQuery.data.values);
  const paths: string[] | undefined = surveyQuery.data?.paths;
  const isWorkflowMissing: boolean = paths !== undefined && !paths.includes(TEST_WORKFLOW_FILE);
  const isOn: boolean = missingLabels.length === 0 && !isWorkflowMissing;
  return (
    <p className={`${styles.headline} ${styles.body}`} role="status">
      <StatusBadge tone={isOn ? StatusTone.OK : StatusTone.WAITING} label={isOn ? "테스터가 켜져 있어요" : "테스터가 꺼져 있어요"} />
      <span>{isWorkflowMissing ? <WorkflowGuide hasMissingValue={missingLabels.length > 0} /> : getStatusText(missingLabels)}</span>
    </p>
  );
}

function getStatusText(missingLabels: readonly string[]): string {
  if (missingLabels.length === 0) {
    return "PR 이 올라오면 리뷰 전에 테스터가 먼저 확인해요.";
  }
  const particle: "가" | "이" = missingLabels.at(-1) === "테스트 경로" ? "가" : "이";
  return `${missingLabels.join("과 ")}${particle} 비어 있어요. 아래 「빠른 설정」으로 채울 수 있어요.`;
}

function WorkflowGuide({ hasMissingValue }: { hasMissingValue: boolean }): JSX.Element {
  return (
    <>
      {hasMissingValue ? "켜려면 두 가지가 필요해요. ① 아래 「빠른 설정」으로 값을 채워 저장해요. ②" : " 값은 다 적혀 있고, 남은 것은"} 테스터를 돌리는 파일(<code>claude-test.yml</code>)을 이 저장소의{" "}
      <code>.github/workflows</code> 폴더에 넣어요.{" "}
      <a href={TEST_WORKFLOW_URL} target="_blank" rel="noreferrer">
        넣을 파일 보기(새 탭)
      </a>
      {" · "}
      <Link to={SETTINGS_SYSTEM_PATH}>무엇이 빠졌는지 점검하기</Link>
    </>
  );
}

function SavedMeaning(): JSX.Element {
  const settingsQuery: UseQueryResult<SettingsFile, Error> = useGetSettingsFile();
  if (settingsQuery.data === undefined) {
    return <></>;
  }
  const { values }: SettingsFile = settingsQuery.data;
  const command: string = values.CLAUDE_TEST_COMMAND ?? "";
  const paths: string = values.CLAUDE_TEST_PATHS ?? "";
  const captureFolder: string = values.CLAUDE_TEST_CAPTURE_DIR ?? "";
  return (
    <Section title="지금 설정이 하는 일">
      <dl className={meaningStyles.meaning}>
        <div>
          <dt>
            어떻게 확인하나요 <span className={meaningStyles.name}>검사 명령</span>
          </dt>
          <dd>{command === "" ? <NotSet /> : <CommandMeaning command={command} />}</dd>
        </div>
        <div>
          <dt>
            테스터가 고칠 수 있는 곳 <span className={meaningStyles.name}>테스트 경로</span>
          </dt>
          <dd>{paths === "" ? <NotSet /> : <PathsMeaning paths={paths} />}</dd>
        </div>
        <div>
          <dt>
            화면 사진 <span className={meaningStyles.name}>캡처 폴더</span>
          </dt>
          <dd>
            {captureFolder === "" ? (
              <span className={meaningStyles.muted}>모으지 않아요. 화면 테스트를 쓸 때만 정해요.</span>
            ) : (
              <p>
                테스트가 <code className={baseStyles.data}>{captureFolder}</code> 폴더에 남긴 화면 사진을 모아 「캡처」 탭에서 보여 줘요.
              </p>
            )}
          </dd>
        </div>
      </dl>
    </Section>
  );
}

function NotSet(): JSX.Element {
  return <span className={meaningStyles.warn}>정해지지 않았어요. 테스터가 일하지 않고 멈춰요.</span>;
}

function CommandMeaning({ command }: { command: string }): JSX.Element {
  return (
    <>
      <p>아래 순서로 돌려요. 모두 오류 없이 끝나야 통과예요.</p>
      <ol>
        {readCommandSteps(command).map(
          (step: CommandStep, index: number): JSX.Element => (
            <li key={`${index}-${step.part}`}>
              {step.meaning ?? "직접 적은 명령을 돌려요"} <code className={baseStyles.data}>{step.part}</code>
            </li>
          ),
        )}
      </ol>
    </>
  );
}

function PathsMeaning({ paths }: { paths: string }): JSX.Element {
  return (
    <ul>
      {readPathMeanings(paths).map(
        ({ pattern, meaning }: PathMeaning): JSX.Element => (
          <li key={pattern}>
            {meaning} <code className={baseStyles.data}>{pattern}</code>
          </li>
        ),
      )}
    </ul>
  );
}

function PlaywrightGuide(): JSX.Element {
  return (
    <details className={`${styles.body} ${styles.devNote}`}>
      <summary>개발자용: 화면 테스트(Playwright)를 직접 설정하려면</summary>
      <p className={styles.body}>검사 명령은 이렇게 써요.</p>
      <pre className={styles.command}>{"npm ci && npx playwright install --with-deps chromium && npx playwright test"}</pre>
      <p className={styles.body}>
        <code>playwright.config.ts</code> 의 <code>use.screenshot</code> 을 <code>"on"</code> 으로 두고 <code>outputDir</code> 을 캡처 폴더와 같게 하면, 테스트마다 남은 그림을 캡처 탭에서 봐요.
      </p>
    </details>
  );
}
