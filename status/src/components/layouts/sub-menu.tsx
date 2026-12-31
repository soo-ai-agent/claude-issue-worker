import { useEffect, useRef, type JSX, type RefObject } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";

import { scrollToCurrentLink } from "./scroll-to-current-link";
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

export function SubMenu({ items, label = "하위 메뉴", level = 1 }: SubMenuProps): JSX.Element {
  const { pathname, search } = useLocation();
  const menuRef: RefObject<HTMLElement | null> = useRef<HTMLElement>(null);
  // 이름에 수가 늦게 붙으면 탭이 넓어져 지금 탭이 잘리므로, 이름이 바뀔 때도 다시 넘긴다
  const labelsText: string = items.map((item: SubMenuItem): string => item.label).join("|");

  useEffect((): void => scrollToCurrentLink(menuRef.current), [pathname, search, labelsText]);

  return (
    <nav ref={menuRef} className={styles.subMenu} aria-label={label} data-level={level}>
      {items.map((item: SubMenuItem): JSX.Element => {
        if (item.isActive === undefined) {
          return (
            <NavLink key={item.to} className={styles.link} to={item.to} end>
              {item.label}
            </NavLink>
          );
        }
        return (
          <Link key={item.to} className={styles.link} to={item.to} aria-current={item.isActive(pathname) ? "page" : undefined}>
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
