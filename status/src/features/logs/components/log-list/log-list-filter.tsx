import type { JSX } from "react";
import { Link } from "react-router-dom";

import { SubMenu, type SubMenuItem } from "@/components/layouts/sub-menu";
import { ROLES, type Role } from "@/config/engine";
import { ALL_ROLES, type LogFilter, useLogFilter } from "@/features/logs/hooks/use-log-filter";
import { findRoleAbout, getRoleName } from "@/features/logs/utils/role-name";
import { getTargetLabel } from "@/features/logs/utils/log-target";
import own from "@/features/logs/components/logs.module.css";
import list from "./log-list.module.css";

export function LogListFilter(): JSX.Element {
  const filter: LogFilter = useLogFilter();
  const items: SubMenuItem[] = [
    { to: "?", label: "전체", isActive: (): boolean => filter.role === ALL_ROLES },
    ...ROLES.map((role: Role): SubMenuItem => ({ to: `?role=${role.key}`, label: role.name, isActive: (): boolean => filter.role === role.key })),
  ];
  return (
    <>
      <SubMenu items={items} label="역할" />
      {filter.role === ALL_ROLES
        ? (
          <p className={own.hint}>
            {filter.showPeriodic ? "착수·지켜보기·정리를 「주기 점검」으로 묶었어요. " : "착수·지켜보기·정리는 숨겼어요. "}
            <Link to={filter.makeSearch("periodic", filter.showPeriodic ? null : "1")}>{filter.showPeriodic ? "숨기기" : "함께 보기"}</Link>
          </p>
        )
        : <p className={list.ink}>{getRoleName(filter.role)} — {findRoleAbout(filter.role)}.</p>}
      {filter.target === null
        ? null
        : (
          <p className={list.chip}>
            <span className="data">{getTargetLabel(filter.target)}</span> 로그만 보는 중 ·{" "}
            <Link to={filter.makeSearch("target", null)}>모두 보기</Link>
          </p>
        )}
    </>
  );
}
