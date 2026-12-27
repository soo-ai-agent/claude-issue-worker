import type { BrainEntry } from "@/features/brain/types/brain-entry";

export interface NoteTreeSlot {
  entries: BrainEntry[];
  selectedPath: string | null;
  onSelect: (path: string) => void;
}
