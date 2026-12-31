import type { JSX } from "react";
import { Link } from "react-router";

import { getIssuePath, NEW_ISSUE_PATH } from "@/config/paths";
import { CHANGED_FILES_MAX } from "@/lib/github/issue";
import styles from "./files.module.css";
import baseStyles from "@/components/ui/base.module.css";

interface WorkbenchIntroProps {
  issueNumber: number | null;
  codeRef: string;
  isChangesCut: boolean;
}

export function WorkbenchIntro({ issueNumber, codeRef, isChangesCut }: WorkbenchIntroProps): JSX.Element {
  return (
    <p className={styles.intro}>
      {issueNumber !== null && codeRef === "HEAD" ? (
        "아직 이 이슈에서 바뀐 코드가 없어 지금 저장소의 코드를 보여 줘요."
      ) : (
        <>
          마지막 커밋 <code className={baseStyles.data}>{codeRef.slice(0, 7)}</code>
        </>
      )}
      {" · "}
      {issueNumber === null ? (
        <Link to={NEW_ISSUE_PATH}>새 이슈 맡기기</Link>
      ) : (
        <Link to={getIssuePath(issueNumber, "overview")}>
          이슈 <span className={baseStyles.data}>#{issueNumber}</span> 로 가기
        </Link>
      )}
      {isChangesCut && ` · 바뀐 파일이 많아 처음 ${CHANGED_FILES_MAX}개에만 「바뀜」 표시가 붙어요.`}
    </p>
  );
}
