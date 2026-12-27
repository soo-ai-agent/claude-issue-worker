import { Link } from "react-router-dom";

import type { LogRowTarget } from "@/features/logs/types/log-row-target";
import { getTargetLabel } from "@/features/logs/utils/log-target";
import { getTargetHref } from "@/features/logs/utils/target-href";

export function TargetLink({ target }: { target: LogRowTarget }) {
  const href = getTargetHref(target);
  return href.inApp ? (
    <Link to={href.to}>{getTargetLabel(target)}</Link>
  ) : (
    <a href={href.to}>{getTargetLabel(target)}</a>
  );
}
