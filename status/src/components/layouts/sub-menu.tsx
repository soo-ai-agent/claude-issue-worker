import type { JSX } from "react";
import { Link, matchPath, useLocation, type Location } from "react-router";

import styles from "./sub-menu.module.css";
import { useCurrentLinkInView, type ScrollMenuRefs } from "./use-current-link-in-view";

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
  const { pathname }: Location = useLocation();
  const currentItem: SubMenuItem | undefined = items.find((item: SubMenuItem): boolean => isActiveAt(item, pathname));
  const menuText: string = items.map((item: SubMenuItem): string => item.label).join(" ");
  const { menuRef, currentLinkRef }: ScrollMenuRefs = useCurrentLinkInView(currentItem?.to ?? "", menuText);

  return (
    <nav ref={menuRef} className={styles.subMenu} aria-label={label} data-level={level}>
      {items.map((item: SubMenuItem): JSX.Element => {
        const isCurrent: boolean = item === currentItem;
        return (
          <Link key={item.to} ref={isCurrent ? currentLinkRef : undefined} className={styles.link} to={item.to} aria-current={isCurrent ? "page" : undefined}>
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function isActiveAt({ to, isActive }: SubMenuItem, pathname: string): boolean {
  return isActive === undefined ? matchPath(to, pathname) !== null : isActive(pathname);
}
