import type { JSX } from "react";
import { NavLink } from "react-router-dom";

import styles from "@styles/components/layouts/sub-menu.module.css";

export interface SubMenuItem {
  readonly to: string;
  readonly label: string;
}

interface SubMenuProps {
  readonly items: readonly SubMenuItem[];
  // 화면 낭독기가 읽을 이 메뉴의 이름. 예: "이슈 단계", "설정 구획"
  readonly label?: string;
}

/** 화면 안의 탭 메뉴입니다. 지금 보는 탭에 밑줄을 긋습니다. */
export function SubMenu({ items, label = "하위 메뉴" }: SubMenuProps): JSX.Element {
  return (
    <nav className={styles.subMenu} aria-label={label}>
      {items.map((item: SubMenuItem) => (
        <NavLink key={item.to} className={styles.link} to={item.to} end>{item.label}</NavLink>
      ))}
    </nav>
  );
}
