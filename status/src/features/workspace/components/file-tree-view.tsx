import { type JSX, memo } from "react";

import type { TreeNode } from "@/features/workspace/utils/file-tree";
import styles from "@styles/features/workspace/components/file-tree-view.module.css";

interface FileTreeViewProps {
  readonly nodes: readonly TreeNode[];
  readonly selectedPath: string | null;
  readonly onSelect: (path: string) => void;
  // 「바뀜」 표시를 붙일 파일 경로. 주지 않으면 표시하지 않는다
  readonly markedPaths?: ReadonlySet<string>;
  // 「고치는 중」 표시를 붙일 파일 경로(아직 올리지 않은 내 수정이 있는 파일). 주지 않으면 표시하지 않는다
  readonly editedPaths?: ReadonlySet<string>;
  // 폴더를 모두 펼친 채로 연다. 파일이 몇 개뿐일 때 쓴다
  readonly expandAll?: boolean;
}

/**
 * 폴더는 브라우저의 details 로 접고 펼칩니다. 고른 파일이 든 폴더는 펼친 채로 엽니다.
 * 받은 값이 그대로면 다시 그리지 않아요(편집 칸에 글자를 칠 때마다 큰 나무를 다시 그리지 않게).
 */
export const FileTreeView = memo(function FileTreeView({ nodes, selectedPath, onSelect, markedPaths, editedPaths, expandAll }: FileTreeViewProps): JSX.Element {
  return (
    <ul className={styles.tree}>
      {nodes.map((node: TreeNode) => (
        <li key={node.path}>
          {node.children === undefined
            ? (
              <button
                type="button"
                className={styles.file}
                aria-current={node.path === selectedPath ? "true" : undefined}
                onClick={(): void => onSelect(node.path)}
              >
                {node.name}
                {markedPaths?.has(node.path) ? <span className={styles.mark}>바뀜</span> : null}
                {editedPaths?.has(node.path) ? <span className={styles.mark} data-kind="edited">고치는 중</span> : null}
              </button>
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
                />
              </details>
            )}
        </li>
      ))}
    </ul>
  );
});
