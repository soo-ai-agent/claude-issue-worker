import { useEffect, useRef } from "react";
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
  const { pathname, search } = useLocation();
  const menuRef = useRef<HTMLElement>(null);
  // 이름에 수가 늦게 붙으면 탭이 넓어져 지금 탭이 잘리므로, 이름이 바뀔 때도 다시 넘긴다
  const labelsText = items.map((item) => item.label).join("|");

  useEffect(() => {
    const menu = menuRef.current;
    const current = menu?.querySelector('[aria-current="page"]');
    if (!menu || !current) {
      return;
    }
    const menuBox = menu.getBoundingClientRect();
    const currentBox = current.getBoundingClientRect();
    const emptyWidth = menuBox.width - currentBox.width;
    menu.scrollLeft += currentBox.left - menuBox.left - emptyWidth / 2;
  }, [pathname, search, labelsText]);

  return (
    <nav ref={menuRef} className={styles.subMenu} aria-label={label} data-level={level}>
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
