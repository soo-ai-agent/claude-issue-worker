import type { JSX } from "react";
import { Link } from "react-router-dom";

import { SubMenu, type SubMenuItem } from "@/components/layouts/sub-menu";
import { ROLES, type Role } from "@/config/engine";
import { ALL_ROLES, type LogFilter, useLogFilter } from "@/features/logs/hooks/use-log-filter";
import { roleAbout, roleName } from "@/features/logs/utils/role-name";
import { targetLabelOf } from "@/features/logs/utils/log-target";
import own from "@/features/logs/components/logs.module.css";
import list from "./log-list.module.css";

/** 로그 목록을 거르는 곳입니다. 역할 탭, 주기 점검을 함께 볼지, 지금 거르는 대상을 보여 줘요. */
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
            <Link to={filter.searchWith("periodic", filter.showPeriodic ? null : "1")}>{filter.showPeriodic ? "숨기기" : "함께 보기"}</Link>
          </p>
        )
        : <p className={list.ink}>{roleName(filter.role)} — {roleAbout(filter.role)}.</p>}
      {filter.target === null
        ? null
        : (
          <p className={list.chip}>
            <span className="data">{targetLabelOf(filter.target)}</span> 로그만 보는 중 ·{" "}
            <Link to={filter.searchWith("target", null)}>모두 보기</Link>
          </p>
        )}
    </>
  );
}
