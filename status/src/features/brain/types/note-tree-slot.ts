import type { BrainEntry } from "@/features/brain/types/brain-entry";

export interface NoteTreeSlot {
  readonly entries: readonly BrainEntry[];
  readonly selectedPath: string | null;
  readonly onSelect: (path: string) => void;
}
