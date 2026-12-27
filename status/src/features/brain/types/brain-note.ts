import type { PropertyValue } from "@/features/brain/types/property-value";

export interface BrainNote {
  path: string;
  name: string;
  folder: string;
  properties: Record<string, PropertyValue>;
  tags: string[];
  linkedNames: string[];
  wordCount: number;
}
