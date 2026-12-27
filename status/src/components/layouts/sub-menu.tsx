import { Link, NavLink, useLocation } from "react-router-dom";

import styles from "./sub-menu.module.css";

export interface SubMenuItem {
  to: string;
  label: string;
  isActive?: (pathname: string) => boolean;
}

interface SubMenuProps {
  items: SubMenuItem[];
  label?: string;
  level?: 1 | 2;
}

export function SubMenu({ items, label = "하위 메뉴", level = 1 }: SubMenuProps) {
  const { pathname } = useLocation();
  return (
    <nav className={styles.subMenu} aria-label={label} data-level={level}>
      {items.map((item) =>
        item.isActive === undefined ? (
          <NavLink key={item.to} className={styles.link} to={item.to} end>
            {item.label}
          </NavLink>
        ) : (
          <Link
            key={item.to}
            className={styles.link}
            to={item.to}
            aria-current={item.isActive(pathname) ? "page" : undefined}
          >
            {item.label}
          </Link>
        ),
      )}
    </nav>
  );
}
