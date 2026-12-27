import { Link, NavLink, useLocation } from "react-router-dom";

import styles from "./sub-menu.module.css";

export interface SubMenuItem {
  to: string;
  label: string;
  // 주소가 똑같을 때 말고도 지금 화면으로 보일 때만 적는다
  isActive?: (pathname: string) => boolean;
}

interface SubMenuProps {
  items: SubMenuItem[];
  label?: string;
  level?: 1 | 2;
}

// 화면 안의 탭 메뉴
export function SubMenu({ items, label = "하위 메뉴", level = 1 }: SubMenuProps) {
  const { pathname } = useLocation();
  return (
    <nav className={styles.subMenu} aria-label={label} data-level={level}>
      {items.map((item) => {
        if (item.isActive === undefined) {
          return (
            <NavLink key={item.to} className={styles.link} to={item.to} end>
              {item.label}
            </NavLink>
          );
        }
        return (
          <Link
            key={item.to}
            className={styles.link}
            to={item.to}
            aria-current={item.isActive(pathname) ? "page" : undefined}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
