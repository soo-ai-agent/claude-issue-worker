import { memo, type RefObject } from "react";

import { Button } from "@/components/ui/button";
import type { TreeNode } from "@/features/workspace/utils/file-tree";
import styles from "./file-tree-view.module.css";

export interface FileTreeViewProps {
  nodes: TreeNode[];
  selectedPath: string | null;
  onSelect: (path: string) => void;
  markedPaths?: Set<string>;
  editedPaths?: Set<string>;
  expandAll?: boolean;
  currentRef?: RefObject<HTMLButtonElement | null>;
}

export const FileTreeView = memo(FolderList);

function FolderList(props: FileTreeViewProps) {
  return (
    <ul className={styles.tree}>
      {props.nodes.map((node) => (
        <li key={node.path}>
          {node.children === undefined ? (
            <FileButton {...props} node={node} />
          ) : (
            <details open={props.expandAll || props.selectedPath?.startsWith(`${node.path}/`)}>
              <summary className={styles.folder}>{node.name}</summary>
              <FolderList {...props} nodes={node.children} />
            </details>
          )}
        </li>
      ))}
    </ul>
  );
}

function FileButton({
  node,
  selectedPath,
  onSelect,
  markedPaths,
  editedPaths,
  currentRef,
}: FileTreeViewProps & { node: TreeNode }) {
  const isSelected = node.path === selectedPath;
  return (
    <Button
      ref={isSelected ? currentRef : undefined}
      className={styles.file}
      aria-current={isSelected ? "true" : undefined}
      onClick={() => onSelect(node.path)}
    >
      {node.name}
      {markedPaths?.has(node.path) && <span className={styles.mark}>바뀜</span>}
      {editedPaths?.has(node.path) && (
        <span className={styles.mark} data-kind="edited">
          고치는 중
        </span>
      )}
    </Button>
  );
}
