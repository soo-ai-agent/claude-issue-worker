import type { JSX } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";

import styles from "@styles/components/layouts/sub-menu.module.css";

export interface SubMenuItem {
  readonly to: string;
  readonly label: string;
  // 주소가 to 와 달라도 이 탭을 고른 것으로 볼 때. 예: 목록 탭 아래의 상세, 새로 만들기 화면
  readonly isActive?: (pathname: string) => boolean;
}

interface SubMenuProps {
  readonly items: readonly SubMenuItem[];
  // 화면 낭독기가 읽을 이 메뉴의 이름. 예: "이슈 단계", "설정 구획"
  readonly label?: string;
  // 2 면 탭 아래 둘째 줄의 하위 탭(작은 알약 모양)
  readonly level?: 1 | 2;
}

/** 화면 안의 탭 메뉴입니다. 지금 보는 탭에 밑줄을 긋습니다. */
export function SubMenu({ items, label = "하위 메뉴", level = 1 }: SubMenuProps): JSX.Element {
  const { pathname } = useLocation();
  return (
    <nav className={styles.subMenu} aria-label={label} data-level={level}>
      {items.map((item: SubMenuItem) => item.isActive === undefined
        ? <NavLink key={item.to} className={styles.link} to={item.to} end>{item.label}</NavLink>
        : (
          <Link key={item.to} className={styles.link} to={item.to} aria-current={item.isActive(pathname) ? "page" : undefined}>
            {item.label}
          </Link>
        ))}
    </nav>
  );
}
