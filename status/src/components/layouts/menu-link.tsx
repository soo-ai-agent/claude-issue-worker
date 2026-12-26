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
  // 그 주소와 꼭 같을 때만 지금 메뉴로 본다(홈)
  readonly isEnd?: boolean;
  // 옆으로 밀리는 메뉴 줄. 주면 지금 메뉴가 될 때 그 줄 한가운데로 민다
  readonly menuRef?: RefObject<HTMLElement | null>;
}

/** 앱 셸의 메뉴 링크 하나입니다. 지금 화면의 링크에는 NavLink 가 aria-current="page" 를 답니다. */
export function MenuLink({ to, label, icon, isEnd = false, menuRef }: MenuLinkProps): JSX.Element {
  const { isFolded }: MenuFoldSetting = useMenuFold();
  const linkRef: RefObject<HTMLAnchorElement | null> = useRef<HTMLAnchorElement>(null);
  const { pathname } = useLocation();
  const isCurrent: boolean = useMatch({ path: to, end: isEnd }) !== null;

  // 메뉴 줄의 스크롤 위치는 React 밖(브라우저)의 값이라 effect 에서 ref 로 맞춘다.
  // 좁은 화면의 가로 메뉴는 옆으로 밀어 봐야 해서, 화면을 옮길 때마다 지금 메뉴를 메뉴 줄 한가운데로 민다.
  // 넓은 화면의 세로 메뉴는 옆으로 밀리지 않아 아무 일도 없다. scrollIntoView 는 본문까지 위로 끌어올려 쓰지 않는다
  useEffect((): void => {
    if (!isCurrent || menuRef === undefined || menuRef.current === null || linkRef.current === null) {
      return;
    }
    const menuBox: DOMRect = menuRef.current.getBoundingClientRect();
    const linkBox: DOMRect = linkRef.current.getBoundingClientRect();
    menuRef.current.scrollLeft += linkBox.left - menuBox.left - (menuBox.width - linkBox.width) / 2;
  }, [isCurrent, pathname, menuRef]);

  return (
    // 접힌 띠에는 글자가 보이지 않아 마우스를 올리면 이름이 뜨게 한다. 읽어 주는 이름은 안의 글자 그대로다
    <NavLink ref={linkRef} className={styles.menuLink} to={to} end={isEnd} title={isFolded ? label : undefined}>
      <Icon name={icon} />
      <span className={styles.menuText}>{label}</span>
    </NavLink>
  );
}
