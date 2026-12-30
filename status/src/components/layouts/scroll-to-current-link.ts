export function scrollToCurrentLink(menu: HTMLElement | null) {
  const link = menu?.querySelector('[aria-current="page"]');
  if (!menu || !link) {
    return;
  }
  const menuBox = menu.getBoundingClientRect();
  const linkBox = link.getBoundingClientRect();
  const emptyWidth = menuBox.width - linkBox.width;
  menu.scrollLeft += linkBox.left - menuBox.left - emptyWidth / 2;
}
