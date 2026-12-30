// 엔진 파일을 찾지 못해 기능이 돌지 못할 때 보이는 알림. 무엇이 빠졌는지 보여 주는 설치 점검으로 보낸다
import type { ReactNode } from "react";
import { Link } from "react-router-dom";

import styles from "@/components/query/query-notice.module.css";
import { SETTINGS_SYSTEM_PATH } from "@/config/paths";

interface EngineMissingNoticeProps {
  // 알림 뒤에 붙이는 덧말. 예: 그동안 쓸 수 있는 다른 길
  children?: ReactNode;
}

export function EngineMissingNotice({ children }: EngineMissingNoticeProps) {
  return (
    <p className={styles.error} role="alert">
      이 기능을 돌리는 엔진 파일을 이 저장소 기본 브랜치에서 찾지 못했어요.{" "}
      <Link to={SETTINGS_SYSTEM_PATH}>설치 점검 열기</Link>{" "}
      {children !== undefined && <span>{children}</span>}
    </p>
  );
}
