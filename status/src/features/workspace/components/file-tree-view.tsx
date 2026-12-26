import { type JSX, memo, type NamedExoticComponent, type RefObject } from "react";

import { Button } from "@/components/ui/button";
import type { TreeNode } from "@/features/workspace/utils/file-tree";
import styles from "./file-tree-view.module.css";

export interface FileTreeViewProps {
  readonly nodes: readonly TreeNode[];
  readonly selectedPath: string | null;
  readonly onSelect: (path: string) => void;
  readonly markedPaths?: ReadonlySet<string>;
  readonly editedPaths?: ReadonlySet<string>;
  readonly expandAll?: boolean;
  readonly currentRef?: RefObject<HTMLButtonElement | null>;
}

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
