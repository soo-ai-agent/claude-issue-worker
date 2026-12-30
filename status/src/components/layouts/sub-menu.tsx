import { useEffect, useRef } from "react";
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
  const { pathname, search } = useLocation();
  const menuRef = useRef<HTMLElement>(null);
  // 탭 이름에 수가 늦게 붙어 넓어지면 지금 탭이 잘리므로, 이름이 바뀔 때도 다시 넘긴다
  const labelsText = items.map((item) => item.label).join("|");

  // 탭이 옆으로 넘치는 좁은 화면에서, 지금 탭이 가운데 보이게 넘긴다. 로그처럼 주소의 ? 뒤만 바뀌는 탭도 있다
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
