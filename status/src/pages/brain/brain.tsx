import type { JSX } from "react";

import { BRAIN_FOLDER } from "@/config/engine";
import { BrainVault } from "@/features/brain/components/brain-vault";
import type { NoteTreeSlot } from "@/features/brain/types/note-tree-slot";
import { FileTreeView } from "@/features/workspace/components/file-tree-view";
import { buildTree } from "@/features/workspace/utils/file-tree";

function renderNoteTree(slot: NoteTreeSlot): JSX.Element {
  return <FileTreeView nodes={buildTree(slot.entries, BRAIN_FOLDER)} selectedPath={slot.selectedPath} onSelect={slot.onSelect} />;
}

export function BrainRoute(): JSX.Element {
  return <BrainVault renderTree={renderNoteTree} />;
}
