import { useEffect, useRef, type RefObject } from "react";

export interface ScrollMenuRefs {
  menuRef: RefObject<HTMLElement | null>;
  currentLinkRef: RefObject<HTMLAnchorElement | null>;
}

export function useCurrentLinkInView(currentLinkTo: string, menuText: string = ""): ScrollMenuRefs {
  const menuRef: RefObject<HTMLElement | null> = useRef<HTMLElement>(null);
  const currentLinkRef: RefObject<HTMLAnchorElement | null> = useRef<HTMLAnchorElement>(null);

  useEffect((): void => {
    const menu: HTMLElement | null = menuRef.current;
    const link: HTMLAnchorElement | null = currentLinkRef.current;
    if (menu !== null && link !== null) {
      menu.scrollLeft = link.offsetLeft - (menu.clientWidth - link.offsetWidth) / 2;
    }
  }, [currentLinkTo, menuText]);

  return { menuRef, currentLinkRef };
}
