import type { JSX } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";

import styles from "./sub-menu.module.css";

export interface SubMenuItem {
  readonly to: string;
  readonly label: string;
  readonly isActive?: (pathname: string) => boolean;
}

interface SubMenuProps {
  readonly items: readonly SubMenuItem[];
  readonly label?: string;
  readonly level?: 1 | 2;
}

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
