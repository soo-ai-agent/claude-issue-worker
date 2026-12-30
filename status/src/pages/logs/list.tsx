// 「로그」 화면. 역할이나 대상(이슈, PR, 작업 공간)으로 걸러 실행마다 한 줄씩 보여 준다
import { Link, useSearchParams } from "react-router-dom";

import { PageHeader } from "@/components/layouts/page-header";
import { SubMenu, type SubMenuItem } from "@/components/layouts/sub-menu";
import { ROLES } from "@/config/engine";
import listStyles from "@/features/logs/components/log-list/log-list.module.css";
import { LogList } from "@/features/logs/components/log-list/log-list";
import styles from "@/features/logs/components/logs.module.css";
import { getTargetLabel, parseTargetKey } from "@/features/logs/utils/log-target";
import { makeNextSearch } from "@/features/logs/utils/next-search";

export function LogListRoute() {
  // 거르는 조건은 주소에 적는다. 예: /logs?role=work&target=issue%2317
  const [searchParams] = useSearchParams();
  const roleKey = searchParams.get("role");
  const role = ROLES.find((found) => found.key === roleKey);
  const showPeriodic = searchParams.get("periodic") === "1";
  const target = parseTargetKey(searchParams.get("target"));

  // 역할을 바꿔도 대상으로 거른 조건은 그대로 둔다
  const allMenu: SubMenuItem = {
    to: makeNextSearch(searchParams, "role", null),
    label: "전체",
    isActive: () => role === undefined,
  };
  const roleMenus = ROLES.map((item) => ({
    to: makeNextSearch(searchParams, "role", item.key),
    label: item.name,
    isActive: () => role === item,
  }));

  return (
    <section>
      <PageHeader title="로그" description="역할이 한 번 돌 때마다 남긴 기록이에요." />
      <SubMenu items={[allMenu, ...roleMenus]} label="역할" />
      {role === undefined ? (
        <p className={styles.hint}>
          {showPeriodic
            ? "착수·지켜보기·정리를 「주기 점검」으로 묶었어요. "
            : "착수·지켜보기·정리는 숨겼어요. "}
          <Link to={makeNextSearch(searchParams, "periodic", showPeriodic ? null : "1")}>
            {showPeriodic ? "숨기기" : "함께 보기"}
          </Link>
        </p>
      ) : (
        <p className={listStyles.ink}>
          {role.name} — {role.about}.
        </p>
      )}
      {target !== null && (
        <p className={listStyles.chip}>
          <span className="data">{getTargetLabel(target)}</span> 로그만 보는 중 ·{" "}
          <Link to={makeNextSearch(searchParams, "target", null)}>모두 보기</Link>
        </p>
      )}
      <LogList role={role} showPeriodic={showPeriodic} target={target} />
    </section>
  );
}
