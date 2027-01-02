import type { JSX } from "react";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { Link, Outlet } from "react-router";

import { PageHeader } from "@/components/layouts/page-header";
import { SubMenu, type SubMenuItem } from "@/components/layouts/sub-menu";
import { ENGINE_REPOSITORY_URL } from "@/config/dashboard";
import styles from "@/features/settings/components/settings.module.css";
import { SETTINGS_FILE_PATH, settingsFileOptions, type SettingsFile } from "@/lib/github/settings";

const SETTINGS_SAMPLE_URL: string = `${ENGINE_REPOSITORY_URL}/blob/main/shared/template/${SETTINGS_FILE_PATH}`;

const TABS: SubMenuItem[] = [
  { to: "/settings/system", label: "시스템" },
  { to: "/settings/agent", label: "에이전트" },
  { to: "/settings/project", label: "대상 프로젝트" },
  { to: "/settings/automation", label: "이슈 자동화" },
  { to: "/settings/skills", label: "스킬" },
  { to: "/settings/mcp", label: "MCP 서버" },
];

export function SettingsLayout(): JSX.Element {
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
  const settingsQuery: UseQueryResult<SettingsFile, Error> = useQuery(settingsFileOptions());
  const hasNoFile: boolean = settingsQuery.data?.text === "";
  return (
    <p className={styles.elsewhere}>
      여기에 없는 설정도 있어요. 검사 명령과 테스트 경로는 <Link to="/tests/settings">E2E 테스트 › 설정</Link>, 공유 스킬 저장소는 <Link to="/skills/repo">스킬 › 저장소</Link>, 자동화 켜고 끄기는{" "}
      <Link to="/automation">자동화</Link>에 있어요. 리뷰 통과 기준, 허용 명령, 커밋 규칙은{" "}
      {hasNoFile ? (
        <>
          설정 파일에 직접 적어요. 아직 파일이 없으니{" "}
          <a href={SETTINGS_SAMPLE_URL} target="_blank" rel="noopener noreferrer">
            본보기 파일<span className="sr-only"> (새 탭)</span>
          </a>
          을 <code>{SETTINGS_FILE_PATH}</code> 로 넣어 주세요.
        </>
      ) : (
        <>
          <Link to={`/files?path=${SETTINGS_FILE_PATH}`}>설정 파일</Link>에서 직접 고쳐요.
        </>
      )}
    </p>
  );
}
