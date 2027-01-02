import type { JSX } from "react";
import { Link } from "react-router";

import { CHANGED_FILES_MAX } from "@/lib/github/issue";
import type { IssueDetail } from "@/types/shared";
import styles from "./files.module.css";

interface WorkbenchIntroProps {
  detail: IssueDetail | null;
  codeRef: string;
  isChangesCut: boolean;
}

export function WorkbenchIntro({ detail, codeRef, isChangesCut }: WorkbenchIntroProps): JSX.Element {
  return (
    <p className={styles.intro}>
      {codeRef === "HEAD" ? (
        "아직 이 이슈에서 바뀐 코드가 없어 지금 저장소의 코드를 보여 줘요."
      ) : (
        <>
          마지막 커밋 <code className="data">{codeRef.slice(0, 7)}</code>
        </>
      )}
      {" · "}
      {detail === null ? (
        <Link to="/issues/new">새 이슈 맡기기</Link>
      ) : (
        <Link to={`/issues/${detail.issue.number}/overview`}>
          이슈 <span className="data">#{detail.issue.number}</span> 로 가기
        </Link>
      )}
      {isChangesCut && ` · 바뀐 파일이 많아 처음 ${CHANGED_FILES_MAX}개에만 「바뀜」 표시가 붙어요.`}
    </p>
  );
}
