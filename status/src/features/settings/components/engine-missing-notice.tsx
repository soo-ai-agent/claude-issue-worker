import type { ReactNode, JSX } from "react";
import { Link } from "react-router-dom";

import styles from "@/components/query/query-notice.module.css";
import { SETTINGS_SYSTEM_PATH } from "@/config/paths";

interface EngineMissingNoticeProps {
  children?: ReactNode;
}

export function EngineMissingNotice({ children }: EngineMissingNoticeProps): JSX.Element {
  return (
    <p className={styles.error} role="alert">
      이 기능을 돌리는 엔진 파일을 이 저장소 기본 브랜치에서 찾지 못했어요. <Link to={SETTINGS_SYSTEM_PATH}>설치 점검 열기</Link> {children !== undefined ? <span>{children}</span> : <></>}
    </p>
  );
}
