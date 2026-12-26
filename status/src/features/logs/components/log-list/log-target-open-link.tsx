import type { JSX } from "react";
import { Link } from "react-router-dom";

import type { LogRowTarget } from "@/features/logs/types/log-row-target";
import type { TargetHref } from "@/features/logs/types/target-href";
import { targetLabelOf } from "@/features/logs/utils/log-target";
import { targetHrefOf } from "@/features/logs/utils/target-href";
import list from "./log-list.module.css";

/** 대상 자체의 화면으로 가는 화살표예요. 이슈와 대화는 대시보드, PR 은 GitHub 으로 가요. */
export function LogTargetOpenLink({ target }: { target: LogRowTarget }): JSX.Element {
  const label: string = `${targetLabelOf(target)} 열기`;
  const href: TargetHref = targetHrefOf(target);
  return href.inApp
    ? <Link className={list.open} to={href.to} aria-label={label} title={label}>↗</Link>
    : <a className={list.open} href={href.to} aria-label={label} title={label}>↗</a>;
}
