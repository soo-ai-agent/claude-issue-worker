import type { JSX } from "react";
import { Link } from "react-router-dom";

import type { LogRowTarget } from "@/features/logs/types/log-row-target";
import type { TargetHref } from "@/features/logs/types/target-href";
import { getTargetLabel } from "@/features/logs/utils/log-target";
import { getTargetHref } from "@/features/logs/utils/target-href";
import list from "./log-list.module.css";

export function LogTargetOpenLink({ target }: { target: LogRowTarget }): JSX.Element {
  const label: string = `${getTargetLabel(target)} 열기`;
  const href: TargetHref = getTargetHref(target);
  return href.inApp
    ? <Link className={list.open} to={href.to} aria-label={label} title={label}>↗</Link>
    : <a className={list.open} href={href.to} aria-label={label} title={label}>↗</a>;
}
