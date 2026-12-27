import type { Ref } from "react";

import { Button } from "@/components/ui/button";
import styles from "./files.module.css";

interface OpenTabProps {
  path: string;
  isSelected: boolean;
  isEdited: boolean;
  canClose: boolean;
  itemRef: Ref<HTMLLIElement>;
  buttonRef: Ref<HTMLButtonElement>;
  onSelect: () => void;
  onClose: () => void;
}

export function OpenTab({
  path,
  isSelected,
  isEdited,
  canClose,
  itemRef,
  buttonRef,
  onSelect,
  onClose,
}: OpenTabProps) {
  return (
    <li ref={itemRef} data-current={isSelected ? "" : undefined}>
      <Button
        ref={buttonRef}
        className={styles.tab}
        title={path}
        aria-current={isSelected ? "true" : undefined}
        onClick={onSelect}
      >
        <span className="data">{path.slice(path.lastIndexOf("/") + 1)}</span>
        {isEdited && <span className={styles.editing}>고치는 중</span>}
      </Button>
      {canClose && (
        <Button className={styles.close} aria-label={`${path} 탭 닫기`} onClick={onClose}>
          ×
        </Button>
      )}
    </li>
  );
}
