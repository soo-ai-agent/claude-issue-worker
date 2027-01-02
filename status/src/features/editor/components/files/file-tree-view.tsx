import { memo, type RefObject, type JSX, type MemoExoticComponent } from "react";

import { Button } from "@/components/ui/button";
import type { TreeNode } from "@/features/editor/utils/file-tree";
import styles from "./file-tree-view.module.css";

const NO_PATHS: Set<string> = new Set<string>();

interface FileTreeViewProps {
  nodes: TreeNode[];
  selectedPath: string;
  onSelect: (path: string) => void;
  markedPaths?: Set<string>;
  editedPaths?: Set<string>;
  isAllExpanded?: boolean;
  currentRef?: RefObject<HTMLButtonElement | null>;
}

export const FileTreeView: MemoExoticComponent<(props: FileTreeViewProps) => JSX.Element> = memo(FolderList);

function FolderList(props: FileTreeViewProps): JSX.Element {
  return (
    <ul className={styles.tree}>
      {props.nodes.map(
        (node: TreeNode): JSX.Element => (
          <li key={node.path}>
            {node.isFolder ? (
              <details open={props.isAllExpanded || props.selectedPath.startsWith(`${node.path}/`)}>
                <summary className={styles.folder}>{node.name}</summary>
                <FolderList {...props} nodes={node.children} />
              </details>
            ) : (
              <FileButton {...props} node={node} />
            )}
          </li>
        ),
      )}
    </ul>
  );
}

function FileButton({ node, selectedPath, onSelect, markedPaths = NO_PATHS, editedPaths = NO_PATHS, currentRef }: FileTreeViewProps & { node: TreeNode }): JSX.Element {
  const isSelected: boolean = node.path === selectedPath;
  return (
    <Button ref={isSelected ? currentRef : undefined} className={styles.file} aria-current={isSelected ? "true" : undefined} onClick={(): void => onSelect(node.path)}>
      {node.name}
      {markedPaths.has(node.path) ? <span className={styles.mark}>바뀜</span> : <></>}
      {editedPaths.has(node.path) ? (
        <span className={styles.mark} data-kind="edited">
          고치는 중
        </span>
      ) : (
        <></>
      )}
    </Button>
  );
}
