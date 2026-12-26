import { type JSX, type RefObject, useEffect, useRef } from "react";
import { NavLink, useLocation, useMatch } from "react-router-dom";

import { Icon, type IconName } from "@/components/ui/icon";
import { useMenuFold } from "@/stores/menu-fold";
import type { MenuFoldSetting } from "@/stores/use-menu-folded";
import styles from "@/components/layouts/app-layout.module.css";

export interface MenuLinkProps {
  readonly to: string;
  readonly label: string;
  readonly icon: IconName;
  readonly isEnd?: boolean;
  readonly menuRef?: RefObject<HTMLElement | null>;
}

export function MenuLink({ to, label, icon, isEnd = false, menuRef }: MenuLinkProps): JSX.Element {
  const { isFolded }: MenuFoldSetting = useMenuFold();
  const linkRef: RefObject<HTMLAnchorElement | null> = useRef<HTMLAnchorElement>(null);
  const { pathname } = useLocation();
  const isCurrent: boolean = useMatch({ path: to, end: isEnd }) !== null;

  useEffect((): void => {
    if (!isCurrent || menuRef === undefined || menuRef.current === null || linkRef.current === null) {
      return;
    }
    const menuBox: DOMRect = menuRef.current.getBoundingClientRect();
    const linkBox: DOMRect = linkRef.current.getBoundingClientRect();
    menuRef.current.scrollLeft += linkBox.left - menuBox.left - (menuBox.width - linkBox.width) / 2;
  }, [isCurrent, pathname, menuRef]);

  return (
    <NavLink ref={linkRef} className={styles.menuLink} to={to} end={isEnd} title={isFolded ? label : undefined}>
      <Icon name={icon} />
      <span className={styles.menuText}>{label}</span>
    </NavLink>
  );
}
