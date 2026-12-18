export enum Actor {
  Person = "사람",
  Dispatch = "착수",
  Worker = "일꾼",
  Tester = "테스터",
  Reviewer = "리뷰어",
  Engine = "엔진",
}

export interface TimelineEvent {
  readonly at: string;
  readonly numberText: string;
  readonly actor: Actor;
  readonly text: string;
  readonly url: string;
}

export interface TimelineDay {
  readonly day: string;
  readonly events: readonly TimelineEvent[];
}
