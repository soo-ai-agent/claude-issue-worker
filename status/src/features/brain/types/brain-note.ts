import type { PropertyValue } from "@/features/brain/types/property-value";

export interface BrainNote {
  readonly path: string;
  readonly name: string;
  readonly folder: string;
  readonly properties: Readonly<Record<string, PropertyValue>>;
  readonly tags: readonly string[];
  readonly linkedNames: readonly string[];
  readonly wordCount: number;
}
