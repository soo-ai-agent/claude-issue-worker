import type { JSX } from "react";

import { BRAIN_FOLDER } from "@/config/engine";
import { BrainVault } from "@/features/brain/components/brain-vault";
import type { NoteTreeSlot } from "@/features/brain/types/note-tree-slot";
import { FileTreeView } from "@/features/workspace/components/file-tree-view";
import { buildTree } from "@/features/workspace/utils/file-tree";

// 폴더 나무는 작업 공간 기능의 컴포넌트다. 브레인 기능이 그것을 import 하지 않게 화면이 이어 준다
function renderNoteTree(slot: NoteTreeSlot): JSX.Element {
  return <FileTreeView nodes={buildTree(slot.entries, BRAIN_FOLDER)} selectedPath={slot.selectedPath} onSelect={slot.onSelect} />;
}

/** 「브레인」 화면입니다. 노트와 노트 사이의 링크를 그래프로 보고, 노트를 열어 읽어요. */
export function BrainRoute(): JSX.Element {
  return <BrainVault renderTree={renderNoteTree} />;
}
