import type { JSX, MouseEvent } from "react";
import type { SlashItem } from "@/features/prompt/types/slash-item";
import styles from "./prompt.module.css";

interface SlashMenuProps {
  id: string;
  items: SlashItem[];
  activeItem: SlashItem;
  onPick: (item: SlashItem) => void;
}

export function SlashMenu({ id, items, activeItem, onPick }: SlashMenuProps): JSX.Element {
  return (
    <ul id={id} className={styles.menu} role="listbox" aria-label="명령과 스킬">
      {items.map(
        (item: SlashItem): JSX.Element => (
          <li
            key={getItemId(id, item)}
            ref={item === activeItem ? scrollIntoMenu : undefined}
            id={getItemId(id, item)}
            className={styles.item}
            role="option"
            aria-selected={item === activeItem}
            // 누르는 동안 글 칸이 초점을 잃으면 목록이 먼저 닫힌다
            onMouseDown={(event: MouseEvent<HTMLLIElement>): void => event.preventDefault()}
            onClick={(): void => onPick(item)}
          >
            <span className={styles.itemName}>/{item.name}</span>
            <span className={styles.itemText}>{item.description}</span>
          </li>
        ),
      )}
    </ul>
  );
}

function scrollIntoMenu(line: HTMLLIElement | null): void {
  line?.scrollIntoView({ block: "nearest" });
}

// 명령과 이름이 같은 스킬이 있을 수 있다
export function getItemId(menuId: string, item: SlashItem): string {
  return `${menuId}-${item.command === null ? "skill" : "command"}-${item.name}`;
}
