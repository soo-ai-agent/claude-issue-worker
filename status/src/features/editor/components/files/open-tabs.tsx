import { type JSX, type RefObject, useEffect, useRef } from "react";

import { OpenTab } from "@/features/editor/components/files/open-tab";
import styles from "./files.module.css";

interface OpenTabsProps {
  readonly paths: readonly string[];
  readonly selectedPath: string | null;
  readonly editedPaths: ReadonlySet<string>;
  readonly onSelect: (path: string) => void;
  readonly onClose: (path: string) => void;
}

/** 열어 둔 파일의 탭입니다. 고치는 중인 파일은 글자로 표시하고, 올리거나 되돌리기 전에는 닫을 수 없어요. */
export function OpenTabs({paths, selectedPath, editedPaths, onSelect, onClose}: OpenTabsProps): JSX.Element {
  const navRef: RefObject<HTMLElement | null> = useRef<HTMLElement>(null);
  // 고른 탭
  const currentRef: RefObject<HTMLLIElement | null> = useRef<HTMLLIElement>(null);
  // 방금 닫은 탭의 자리. 닫은 뒤 그 자리에 온 탭으로 키보드 포커스를 옮기는 데만 쓴다
  const closedIndexRef: RefObject<number | null> = useRef<number | null>(null);
  // 탭마다의 버튼. 경로로 찾는다
  const buttonsRef: RefObject<Map<string, HTMLButtonElement>> = useRef<Map<string, HTMLButtonElement>>(new Map());

  // 스크롤 자리는 React 밖(브라우저)의 값이라 그린 뒤에 ref 로 맞춘다.
  // 탭이 많아 탭 줄이 옆으로 밀릴 때 고른 탭이 가려져 있으면 보이게 민다. 화면 전체는 밀지 않는다
  useEffect((): void => {
    const nav: HTMLElement | null = navRef.current;
    if (nav === null || currentRef.current === null) {
      return;
    }
    const box: DOMRect = nav.getBoundingClientRect();
    const item: DOMRect = currentRef.current.getBoundingClientRect();
    if (item.left < box.left) {
      nav.scrollLeft += item.left - box.left;
    } else if (item.right > box.right) {
      nav.scrollLeft += item.right - box.right;
    }
  }, [selectedPath]);

  // 탭을 닫으면 누른 닫기 버튼이 사라져 키보드 포커스가 문서 맨 위로 떨어진다. 그 자리에 온 탭(마지막이었으면 앞 탭)으로 데려온다.
  // 고른 탭은 주소가 바뀌어야 사라지고 주소는 누른 뒤에 바뀐다. 그래서 누른 자리에서 옮기지 못하고 탭이 줄어든 뒤에 옮긴다
  useEffect((): void => {
    if (closedIndexRef.current === null) {
      return;
    }
    const nextPath: string | undefined = paths[Math.min(closedIndexRef.current, paths.length - 1)];
    buttonsRef.current.get(nextPath ?? "")?.focus();
    closedIndexRef.current = null;
  // 탭의 수가 바뀔 때만 본다. paths 는 그릴 때마다 새 배열이라 넣으면 매번 돈다
  }, [paths.length]);

  function closeAt(path: string, index: number): void {
    closedIndexRef.current = index;
    onClose(path);
  }

  function keepButton(path: string, button: HTMLButtonElement | null): void {
    if (button === null) {
      buttonsRef.current.delete(path);
    } else {
      buttonsRef.current.set(path, button);
    }
  }

  return (
    <nav ref={navRef} className={styles.tabs} aria-label="열어 둔 파일">
      <ul>
        {paths.map((path: string, index: number): JSX.Element => (
          <OpenTab
            key={path}
            path={path}
            isSelected={path === selectedPath}
            isEdited={editedPaths.has(path)}
            canClose={!editedPaths.has(path) && paths.length > 1}
            itemRef={path === selectedPath ? currentRef : null}
            buttonRef={(button: HTMLButtonElement | null): void => keepButton(path, button)}
            onSelect={(): void => onSelect(path)}
            onClose={(): void => closeAt(path, index)}
          />
        ))}
      </ul>
    </nav>
  );
}
