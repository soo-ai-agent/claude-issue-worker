import type { BrainEntry } from "@/features/brain/types/brain-entry";
import type { BrainNote } from "@/features/brain/types/brain-note";

export interface BrainFolder {
  branch: string;
  entries: BrainEntry[];
  notePaths: string[];
  notes: BrainNote[];
}
