import type { JSX } from "react";
import { Link } from "react-router-dom";

import type { LogRowTarget } from "@/features/logs/types/log-row-target";
import type { TargetHref } from "@/features/logs/types/target-href";
import { getTargetLabel } from "@/features/logs/utils/log-target";
import { getTargetHref } from "@/features/logs/utils/target-href";

export function TargetLink({ target }: { target: LogRowTarget }): JSX.Element {
  const href: TargetHref = getTargetHref(target);
  return href.inApp ? <Link to={href.to}>{getTargetLabel(target)}</Link> : <a href={href.to}>{getTargetLabel(target)}</a>;
}
