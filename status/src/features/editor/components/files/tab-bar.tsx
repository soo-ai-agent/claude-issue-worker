// 파일 내용 위의 막대. 파일 목록을 접는 버튼과 열어 둔 파일의 탭을 둔다
import { type Ref, useEffect, useRef } from "react";

import { Button } from "@/components/ui/button";
import { Icon, IconName } from "@/components/ui/icon";
import styles from "./files.module.css";

interface TabBarProps extends OpenTabsProps {
  isListFolded: boolean;
  onToggleList: () => void;
}

export function TabBar({ isListFolded, onToggleList, ...tabsProps }: TabBarProps) {
  return (
    <div className={styles.tabBar}>
      <Button
        className={styles.fold}
        aria-expanded={!isListFolded}
        aria-controls="files-list"
        onClick={onToggleList}
      >
        <Icon name={isListFolded ? IconName.UNFOLD : IconName.FOLD} />
        {isListFolded ? "파일 목록 펴기" : "파일 목록 접기"}
      </Button>
      {tabsProps.tabs.length > 0 && <OpenTabs {...tabsProps} />}
    </div>
  );
}

interface OpenTabsProps {
  tabs: string[];
  selectedPath: string | null;
  draftPaths: string[];
  onSelect: (path: string) => void;
  onClose: (path: string) => void;
}

function OpenTabs({ tabs, selectedPath, draftPaths, onSelect, onClose }: OpenTabsProps) {
  const navRef = useRef<HTMLElement>(null);
  const selectedTabRef = useRef<HTMLLIElement>(null);
  const tabButtonsRef = useRef(new Map<string, HTMLButtonElement>());
  const closedIndexRef = useRef<number | null>(null);

  // 고른 탭이 막대 밖에 있으면 보이는 데까지만 옆으로 민다
  useEffect(() => {
    const nav = navRef.current;
    if (nav === null || selectedTabRef.current === null) {
      return;
    }
    const navBox = nav.getBoundingClientRect();
    const tabBox = selectedTabRef.current.getBoundingClientRect();
    if (tabBox.left < navBox.left) {
      nav.scrollLeft += tabBox.left - navBox.left;
    } else if (tabBox.right > navBox.right) {
      nav.scrollLeft += tabBox.right - navBox.right;
    }
  }, [selectedPath]);

  // 탭을 닫으면 누른 버튼이 사라지므로, 그 자리에 온 탭으로 포커스를 옮긴다
  useEffect(() => {
    if (closedIndexRef.current === null) {
      return;
    }
    const nextIndex = Math.min(closedIndexRef.current, tabs.length - 1);
    tabButtonsRef.current.get(tabs[nextIndex] ?? "")?.focus();
    closedIndexRef.current = null;
  }, [tabs.length]);

  function closeTab(path: string, index: number) {
    closedIndexRef.current = index;
    onClose(path);
  }

  function rememberButton(path: string, button: HTMLButtonElement | null) {
    if (button === null) {
      tabButtonsRef.current.delete(path);
    } else {
      tabButtonsRef.current.set(path, button);
    }
  }

  return (
    <nav ref={navRef} className={styles.tabs} aria-label="열어 둔 파일">
      <ul>
        {tabs.map((path, index) => {
          const isSelected = path === selectedPath;
          const isEdited = draftPaths.includes(path);
          return (
            <OpenTab
              key={path}
              path={path}
              isSelected={isSelected}
              isEdited={isEdited}
              canClose={!isEdited && tabs.length > 1}
              itemRef={isSelected ? selectedTabRef : null}
              buttonRef={(button) => rememberButton(path, button)}
              onSelect={() => onSelect(path)}
              onClose={() => closeTab(path, index)}
            />
          );
        })}
      </ul>
    </nav>
  );
}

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

function OpenTab({
  path,
  isSelected,
  isEdited,
  canClose,
  itemRef,
  buttonRef,
  onSelect,
  onClose,
}: OpenTabProps) {
  const fileName = path.slice(path.lastIndexOf("/") + 1);
  return (
    <li ref={itemRef} data-current={isSelected ? "" : undefined}>
      <Button
        ref={buttonRef}
        className={styles.tab}
        title={path}
        aria-current={isSelected ? "true" : undefined}
        onClick={onSelect}
      >
        <span className="data">{fileName}</span>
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
