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

// 파일과 폴더를 폴더 모양으로 보여 준다. 폴더는 누르면 펼쳐지고, 파일은 누르면 골라진다
export const FileTreeView = memo(FolderList);

// 폴더 안에 또 폴더가 있으면 자기 자신을 한 번 더 그린다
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
