import type { CalloutTone } from "@/features/brain/types/callout-tone";

export interface Callout {
  type: string;
  label: string;
  tone: CalloutTone;
  title: string;
}
