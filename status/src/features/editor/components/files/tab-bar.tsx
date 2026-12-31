import { type Ref, useEffect, useRef, type JSX, type RefObject } from "react";

import { Button } from "@/components/ui/button";
import { Icon, IconName } from "@/components/ui/icon";
import styles from "./files.module.css";
import baseStyles from "@/components/ui/base.module.css";

interface TabBarProps extends OpenTabsProps {
  isListFolded: boolean;
  onToggleList: () => void;
}

export function TabBar({ isListFolded, onToggleList, ...tabsProps }: TabBarProps): JSX.Element {
  return (
    <div className={styles.tabBar}>
      <Button className={styles.fold} aria-expanded={!isListFolded} aria-controls="files-list" onClick={onToggleList}>
        <Icon name={isListFolded ? IconName.UNFOLD : IconName.FOLD} />
        {isListFolded ? "파일 목록 펴기" : "파일 목록 접기"}
      </Button>
      {tabsProps.tabs.length > 0 ? <OpenTabs {...tabsProps} /> : <></>}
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

function OpenTabs({ tabs, selectedPath, draftPaths, onSelect, onClose }: OpenTabsProps): JSX.Element {
  const navRef: RefObject<HTMLElement | null> = useRef<HTMLElement>(null);
  const selectedTabRef: RefObject<HTMLLIElement | null> = useRef<HTMLLIElement>(null);
  const tabButtonsRef: RefObject<Map<string, HTMLButtonElement>> = useRef(new Map<string, HTMLButtonElement>());
  const closedIndexRef: RefObject<number | null> = useRef<number | null>(null);

  useEffect((): void => {
    const nav: HTMLElement | null = navRef.current;
    if (nav === null || selectedTabRef.current === null) {
      return;
    }
    const navBox: DOMRect = nav.getBoundingClientRect();
    const tabBox: DOMRect = selectedTabRef.current.getBoundingClientRect();
    if (tabBox.left < navBox.left) {
      nav.scrollLeft += tabBox.left - navBox.left;
    } else if (tabBox.right > navBox.right) {
      nav.scrollLeft += tabBox.right - navBox.right;
    }
  }, [selectedPath]);

  // 닫으면 누른 버튼이 사라져 포커스가 문서 맨 위로 떨어진다
  useEffect((): void => {
    if (closedIndexRef.current === null) {
      return;
    }
    const nextIndex: number = Math.min(closedIndexRef.current, tabs.length - 1);
    tabButtonsRef.current.get(tabs[nextIndex] ?? "")?.focus();
    closedIndexRef.current = null;
  }, [tabs.length]);

  function closeTab(path: string, index: number): void {
    closedIndexRef.current = index;
    onClose(path);
  }

  function rememberButton(path: string, button: HTMLButtonElement | null): void {
    if (button === null) {
      tabButtonsRef.current.delete(path);
    } else {
      tabButtonsRef.current.set(path, button);
    }
  }

  return (
    <nav ref={navRef} className={styles.tabs} aria-label="열어 둔 파일">
      <ul>
        {tabs.map((path: string, index: number): JSX.Element => {
          const isSelected: boolean = path === selectedPath;
          const hasDraft: boolean = draftPaths.includes(path);
          return (
            <OpenTab
              key={path}
              path={path}
              isSelected={isSelected}
              hasDraft={hasDraft}
              canClose={!hasDraft && tabs.length > 1}
              itemRef={isSelected ? selectedTabRef : null}
              buttonRef={(button: HTMLButtonElement | null): void => rememberButton(path, button)}
              onSelect={(): void => onSelect(path)}
              onClose={(): void => closeTab(path, index)}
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
  hasDraft: boolean;
  canClose: boolean;
  itemRef: Ref<HTMLLIElement>;
  buttonRef: Ref<HTMLButtonElement>;
  onSelect: () => void;
  onClose: () => void;
}

function OpenTab({ path, isSelected, hasDraft, canClose, itemRef, buttonRef, onSelect, onClose }: OpenTabProps): JSX.Element {
  const fileName: string = path.slice(path.lastIndexOf("/") + 1);
  return (
    <li ref={itemRef} data-current={isSelected ? "" : undefined}>
      <Button ref={buttonRef} className={styles.tab} title={path} aria-current={isSelected ? "true" : undefined} onClick={onSelect}>
        <span className={baseStyles.data}>{fileName}</span>
        {hasDraft ? <span className={styles.editing}>고치는 중</span> : <></>}
      </Button>
      {canClose ? (
        <Button className={styles.close} aria-label={`${path} 탭 닫기`} onClick={onClose}>
          ×
        </Button>
      ) : (
        <></>
      )}
    </li>
  );
}
