import type { JSX } from "react";
import { Link } from "react-router-dom";

import type { LogRowTarget } from "@/features/logs/types/log-row-target";
import type { TargetHref } from "@/features/logs/types/target-href";
import { targetLabelOf } from "@/features/logs/utils/log-target";
import { targetHrefOf } from "@/features/logs/utils/target-href";

/** 대상 이름을 그 화면으로 가는 링크로 그려요. 이슈와 대화는 대시보드, PR 은 GitHub 으로 가요. */
export function TargetLink({ target }: { target: LogRowTarget }): JSX.Element {
  const href: TargetHref = targetHrefOf(target);
  return href.inApp ? <Link to={href.to}>{targetLabelOf(target)}</Link> : <a href={href.to}>{targetLabelOf(target)}</a>;
}
