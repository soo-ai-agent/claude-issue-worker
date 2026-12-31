import type { JSX } from "react";
import { type UseQueryResult } from "@tanstack/react-query";
import { Link, Outlet } from "react-router";

import { PageHeader } from "@/components/layouts/page-header";
import { SubMenu } from "@/components/layouts/sub-menu";
import { ENGINE_REPOSITORY_URL } from "@/config/dashboard";
import { AUTOMATION_PATH, getFilesPath, SETTINGS_AUTOMATION_PATH, SETTINGS_PATH, SKILLS_REPO_PATH, TESTS_PATH } from "@/config/paths";
import styles from "@/features/settings/components/settings.module.css";
import { SETTINGS_FILE_PATH, type SettingsFile } from "@/lib/github/settings";
import { PageContainer } from "@/components/layouts/page-container";
import baseStyles from "@/components/ui/base.module.css";
import { useGetSettingsFile } from "@/hooks/use-get-settings-file";

const SETTINGS_SAMPLE_URL: string = `${ENGINE_REPOSITORY_URL}/blob/main/template/${SETTINGS_FILE_PATH}`;

const TABS = [
  { to: `${SETTINGS_PATH}/system`, label: "시스템" },
  { to: `${SETTINGS_PATH}/agent`, label: "에이전트" },
  { to: `${SETTINGS_PATH}/project`, label: "대상 프로젝트" },
  { to: SETTINGS_AUTOMATION_PATH, label: "이슈 자동화" },
  { to: `${SETTINGS_PATH}/skills`, label: "스킬" },
  { to: `${SETTINGS_PATH}/mcp`, label: "MCP 서버" },
];

export function SettingsLayout(): JSX.Element {
  return (
    <PageContainer>
      <SettingsLayoutContent />
    </PageContainer>
  );
}

function SettingsLayoutContent(): JSX.Element {
  return (
    <section>
      <PageHeader title="설정" description="저장하면 작업 저장소에 커밋돼요." />
      <SubMenu items={TABS} />
      <div className={styles.content}>
        <Outlet />
        <SettingsElsewhere />
      </div>
    </section>
  );
}

function SettingsElsewhere(): JSX.Element {
  const settingsQuery: UseQueryResult<SettingsFile, Error> = useGetSettingsFile();
  const hasNoFile: boolean = settingsQuery.data?.text === "";
  return (
    <p className={styles.elsewhere}>
      여기에 없는 설정도 있어요. 검사 명령과 테스트 경로는 <Link to={`${TESTS_PATH}/settings`}>E2E 테스트 › 설정</Link>, 공유 스킬 저장소는 <Link to={SKILLS_REPO_PATH}>스킬 › 저장소</Link>, 자동화
      켜고 끄기는 <Link to={AUTOMATION_PATH}>자동화</Link>에 있어요. 리뷰 통과 기준, 허용 명령, 커밋 규칙은{" "}
      {hasNoFile ? (
        <>
          설정 파일에 직접 적어요. 아직 파일이 없으니{" "}
          <a href={SETTINGS_SAMPLE_URL} target="_blank" rel="noopener noreferrer">
            본보기 파일<span className={baseStyles.srOnly}> (새 탭)</span>
          </a>
          을 <code>{SETTINGS_FILE_PATH}</code> 로 넣어 주세요.
        </>
      ) : (
        <>
          <Link to={getFilesPath(null, { path: SETTINGS_FILE_PATH })}>설정 파일</Link>에서 직접 고쳐요.
        </>
      )}
    </p>
  );
}
