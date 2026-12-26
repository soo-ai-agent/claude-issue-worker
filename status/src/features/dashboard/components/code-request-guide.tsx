import type { JSX } from "react";
import { Link } from "react-router-dom";

import { NEW_ISSUE_PATH } from "@/config/paths";
import type { Issue } from "@/types/github/issue";

/** 코드 위에 두는 안내 문장입니다. 열린 이슈면 줄을 골라 요청하는 법을, 닫힌 이슈면 요청할 수 없다는 것과 새 이슈로 가는 길을 알려요. */
export function CodeRequestGuide({ issue }: { readonly issue: Issue }): JSX.Element {
  if (issue.state !== "open") {
    return (
      <>
        닫힌 이슈라 고쳐 달라고 요청할 수 없어요.{" "}
        <Link to={NEW_ISSUE_PATH}>새 이슈 맡기기</Link>
      </>
    );
  }
  return (
    <>
      고칠 줄의 <strong>번호</strong>를 누르면 Claude 에게 고쳐 달라고 요청할 수 있어요.
      <span className="sr-only"> 키보드로는 위아래 화살표 키로 줄을 옮기고 Enter 로 골라요.</span>
    </>
  );
}
