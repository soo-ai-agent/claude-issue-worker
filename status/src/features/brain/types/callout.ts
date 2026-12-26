import type { CalloutTone } from "@/features/brain/types/callout-tone";

export interface Callout {
  readonly type: string;
  readonly label: string;
  readonly tone: CalloutTone;
  readonly title: string;
}
