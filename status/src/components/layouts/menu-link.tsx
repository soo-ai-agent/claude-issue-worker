import { type RefObject, useEffect, useRef } from "react";
import { NavLink, useLocation, useMatch } from "react-router-dom";

import { Icon, type IconName } from "@/components/ui/icon";
import { useMenuFold } from "@/stores/menu-fold";
import styles from "@/components/layouts/app-layout.module.css";

export interface MenuLinkProps {
  to: string;
  label: string;
  icon: IconName;
  isEnd?: boolean;
  menuRef?: RefObject<HTMLElement | null>;
}

export function MenuLink({ to, label, icon, isEnd = false, menuRef }: MenuLinkProps) {
  const { isFolded } = useMenuFold();
  const linkRef = useRef<HTMLAnchorElement>(null);
  const { pathname } = useLocation();
  const isCurrent = useMatch({ path: to, end: isEnd }) !== null;

  useEffect(() => {
    if (
      !isCurrent ||
      menuRef === undefined ||
      menuRef.current === null ||
      linkRef.current === null
    ) {
      return;
    }
    const menuBox = menuRef.current.getBoundingClientRect();
    const linkBox = linkRef.current.getBoundingClientRect();
    menuRef.current.scrollLeft += linkBox.left - menuBox.left - (menuBox.width - linkBox.width) / 2;
  }, [isCurrent, pathname, menuRef]);

  return (
    <NavLink
      ref={linkRef}
      className={styles.menuLink}
      to={to}
      end={isEnd}
      title={isFolded ? label : undefined}
    >
      <Icon name={icon} />
      <span className={styles.menuText}>{label}</span>
    </NavLink>
  );
}
