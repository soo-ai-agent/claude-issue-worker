export function scrollToCurrentLink(menu: HTMLElement | null): void {
  const link: Element | null | undefined = menu?.querySelector('[aria-current="page"]');
  if (!menu || !link) {
    return;
  }
  const menuBox: DOMRect = menu.getBoundingClientRect();
  const linkBox: DOMRect = link.getBoundingClientRect();
  const emptyWidth: number = menuBox.width - linkBox.width;
  menu.scrollLeft += linkBox.left - menuBox.left - emptyWidth / 2;
}
