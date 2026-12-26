import type { JSX } from "react";
import { Link } from "react-router-dom";

import { StatusBadge } from "@/components/ui/status-badge";
import { issuePath } from "@/config/paths";
import { PersonCause } from "@/features/dashboard/types/person-cause";
import type { PersonGuide } from "@/features/dashboard/utils/person";
import type { Issue } from "@/types/github/issue";
import { StatusTone } from "@/types/status-tone";

/** 목록에서 쓰는 머리: 할 일의 종류(확인, 병합)와 이슈. 색만으로 가리지 않게 글자를 함께 둔다 */
export function PersonIssueHead({ issue, guide }: { readonly issue: Issue; readonly guide: PersonGuide }): JSX.Element {
  const isMerge: boolean = guide.cause === PersonCause.MERGE;
  return (
    <>
      <StatusBadge tone={isMerge ? StatusTone.WAITING : StatusTone.FAILED} label={isMerge ? "병합" : "확인"} />
      <Link to={issuePath(issue.number, "overview")}>#{issue.number} <span className="data">{issue.title}</span></Link>
    </>
  );
}
