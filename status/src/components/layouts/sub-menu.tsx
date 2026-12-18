import type { JSX } from "react";
import { NavLink } from "react-router-dom";

import styles from "@styles/components/layouts/sub-menu.module.css";

export interface SubMenuItem {
  readonly to: string;
  readonly label: string;
}

export function SubMenu({ items }: { items: readonly SubMenuItem[] }): JSX.Element {
  return (
    <nav className={styles.subMenu}>
      {items.map((item: SubMenuItem) => (
        <NavLink key={item.to} className={styles.link} to={item.to} end>{item.label}</NavLink>
      ))}
    </nav>
  );
}
