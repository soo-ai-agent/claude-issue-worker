import { Link } from "react-router-dom";

import { NEW_ISSUE_PATH } from "@/config/paths";
import styles from "@/features/editor/components/commit-panel.module.css";

interface RefusedNoticeProps {
  reason: string;
  isDefault: boolean;
}

export function RefusedNotice({ reason, isDefault }: RefusedNoticeProps) {
  return (
    <p className={styles.blocked} role="status">
      이 코드에 바로 올리지 못하게 막아 둔 규칙(브랜치 보호)이 있을 수 있어요. 자동화
      파일(.github/workflows)을 고쳤다면 토큰에 그 권한이 없어서일 수도 있어요.
      {reason === "" ? null : (
        <>
          {" "}
          GitHub 이 알려 준 이유: <span className="data">{reason}</span>
        </>
      )}{" "}
      {isDefault ? (
        <>
          이럴 때는 <Link to={NEW_ISSUE_PATH}>이슈를 만들어</Link> Claude 에게 맡기면, 검사를 거친
          뒤 반영할 수 있어요.
        </>
      ) : (
        "GitHub 의 저장소 설정에서 이 브랜치의 규칙을 확인해 주세요."
      )}
    </p>
  );
}
