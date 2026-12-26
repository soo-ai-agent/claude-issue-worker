import type { JSX } from "react";
import { Link } from "react-router-dom";

import { issuePath, NEW_ISSUE_PATH } from "@/config/paths";
import { CHANGED_FILES_MAX } from "@/lib/github/issue";
import styles from "./files.module.css";

interface WorkbenchIntroProps {
  // 기본 브랜치를 보고 있으면 null
  readonly issueNumber: number | null;
  readonly codeRef: string;
  readonly isChangesCut: boolean;
}

/** 어느 커밋을 보고 있는지와, 이어서 갈 곳(새 이슈, 보던 이슈)을 한 줄로 알립니다. */
export function WorkbenchIntro({issueNumber, codeRef, isChangesCut}: WorkbenchIntroProps): JSX.Element {
  return (
    <p className={styles.intro}>
      {issueNumber !== null && codeRef === "HEAD"
        ? "아직 이 이슈에서 바뀐 코드가 없어 지금 저장소의 코드를 보여 줘요."
        : <>마지막 커밋 <code className="data">{codeRef.slice(0, 7)}</code></>}
      {" · "}
      {issueNumber === null
        ? <Link to={NEW_ISSUE_PATH}>새 이슈 맡기기</Link>
        : <Link to={issuePath(issueNumber, "overview")}>이슈 <span className="data">#{issueNumber}</span> 로 가기</Link>}
      {isChangesCut ? ` · 바뀐 파일이 많아 처음 ${CHANGED_FILES_MAX}개에만 「바뀜」 표시가 붙어요.` : <></>}
    </p>
  );
}
