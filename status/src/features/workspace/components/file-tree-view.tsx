import { type JSX, memo, type NamedExoticComponent, type RefObject } from "react";

import { Button } from "@/components/ui/button";
import type { TreeNode } from "@/features/workspace/utils/file-tree";
import styles from "./file-tree-view.module.css";

export interface FileTreeViewProps {
  readonly nodes: readonly TreeNode[];
  readonly selectedPath: string | null;
  readonly onSelect: (path: string) => void;
  // 「바뀜」 표시를 붙일 파일 경로. 주지 않으면 표시하지 않는다
  readonly markedPaths?: ReadonlySet<string>;
  // 「고치는 중」 표시를 붙일 파일 경로(아직 올리지 않은 내 수정이 있는 파일). 주지 않으면 표시하지 않는다
  readonly editedPaths?: ReadonlySet<string>;
  // 폴더를 모두 펼친 채로 연다. 파일이 몇 개뿐일 때 쓴다
  readonly expandAll?: boolean;
  // 고른 파일의 버튼을 담을 ref. 목록 칸이 그 버튼을 보이게 밀 때 준다
  readonly currentRef?: RefObject<HTMLButtonElement | null>;
}

/**
 * 폴더는 브라우저의 details 로 접고 펼칩니다. 고른 파일이 든 폴더는 펼친 채로 엽니다.
 * 받은 값이 그대로면 다시 그리지 않아요(편집 칸에 글자를 칠 때마다 큰 나무를 다시 그리지 않게).
 */
export const FileTreeView: NamedExoticComponent<FileTreeViewProps> = memo(function FileTreeView({nodes, selectedPath, onSelect, markedPaths, editedPaths, expandAll, currentRef}: FileTreeViewProps): JSX.Element {
  return (
    <ul className={styles.tree}>
      {nodes.map((node: TreeNode): JSX.Element => (
        <li key={node.path}>
          {node.children === undefined
            ? (
              <Button
                ref={node.path === selectedPath ? currentRef : undefined}
                className={styles.file}
                aria-current={node.path === selectedPath ? "true" : undefined}
                onClick={(): void => onSelect(node.path)}
              >
                {node.name}
                {markedPaths?.has(node.path) ? <span className={styles.mark}>바뀜</span> : <></>}
                {editedPaths?.has(node.path) ? <span className={styles.mark} data-kind="edited">고치는 중</span> : <></>}
              </Button>
            )
            : (
              <details open={expandAll || selectedPath?.startsWith(`${node.path}/`)}>
                <summary className={styles.folder}>{node.name}</summary>
                <FileTreeView
                  nodes={node.children}
                  selectedPath={selectedPath}
                  onSelect={onSelect}
                  markedPaths={markedPaths}
                  editedPaths={editedPaths}
                  expandAll={expandAll}
                  currentRef={currentRef}
                />
              </details>
            )}
        </li>
      ))}
    </ul>
  );
});
