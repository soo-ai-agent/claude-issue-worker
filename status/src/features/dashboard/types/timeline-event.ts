import type { Actor } from "@/features/dashboard/types/actor";

export interface TimelineEvent {
  readonly time: string;
  readonly numberText: string;
  readonly actor: Actor;
  readonly text: string;
  readonly url: string;
}
