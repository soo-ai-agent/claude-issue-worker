import type { JSX } from "react";
import type { LogRowTarget } from "@/features/logs/types/log-row-target";
import { Link, useSearchParams } from "react-router";

import { PageHeader } from "@/components/layouts/page-header";
import { SubMenu, type SubMenuItem } from "@/components/layouts/sub-menu";
import { ROLES, type Role } from "@/config/engine";
import listStyles from "@/features/logs/components/log-list/log-list.module.css";
import { LogList } from "@/features/logs/components/log-list/log-list";
import styles from "@/features/logs/components/logs.module.css";
import { getTargetLabel, parseTargetKey } from "@/features/logs/utils/log-target";
import { makeNextSearch } from "@/features/logs/utils/next-search";
import { PageContainer } from "@/components/layouts/page-container";
import baseStyles from "@/components/ui/base.module.css";

export function LogListRoute(): JSX.Element {
  return (
    <PageContainer>
      <LogListContent />
    </PageContainer>
  );
}

function LogListContent(): JSX.Element {
  const [searchParams] = useSearchParams();
  const roleKey: string | null = searchParams.get("role");
  const role: Role | undefined = ROLES.find((found: Role): boolean => found.key === roleKey);
  const isPeriodicShown: boolean = searchParams.get("periodic") === "1";
  const target: LogRowTarget | null = parseTargetKey(searchParams.get("target"));

  const allMenu: SubMenuItem = {
    to: makeNextSearch(searchParams, "role", null),
    label: "전체",
    isActive: (): boolean => role === undefined,
  };
  const roleMenus = ROLES.map((item: Role) => ({
    to: makeNextSearch(searchParams, "role", item.key),
    label: item.name,
    isActive: (): boolean => role === item,
  }));

  return (
    <section>
      <PageHeader title="로그" description="역할이 한 번 돌 때마다 남긴 기록이에요." />
      <SubMenu items={[allMenu, ...roleMenus]} label="역할" />
      {role === undefined ? (
        <p className={styles.hint}>
          {isPeriodicShown ? "착수·지켜보기·정리를 「주기 점검」으로 묶었어요. " : "착수·지켜보기·정리는 숨겼어요. "}
          <Link to={makeNextSearch(searchParams, "periodic", isPeriodicShown ? null : "1")}>{isPeriodicShown ? "숨기기" : "함께 보기"}</Link>
        </p>
      ) : (
        <p className={listStyles.ink}>
          {role.name} — {role.about}.
        </p>
      )}
      {target !== null ? (
        <p className={listStyles.chip}>
          <span className={baseStyles.data}>{getTargetLabel(target)}</span> 로그만 보는 중 · <Link to={makeNextSearch(searchParams, "target", null)}>모두 보기</Link>
        </p>
      ) : (
        <></>
      )}
      <LogList role={role} isPeriodicShown={isPeriodicShown} target={target} />
    </section>
  );
}
