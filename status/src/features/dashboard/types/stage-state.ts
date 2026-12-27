import type { PersonCause } from "@/features/dashboard/types/person-cause";
import type { Progress } from "@/features/dashboard/types/progress";
import type { Stage } from "@/features/dashboard/types/stage";

export type StageState =
  | { progress: Progress.RUNNING; stage: Stage; since: string }
  | { progress: Progress.WAITING; stage: Stage }
  | { progress: Progress.LIMITED; stage: Stage }
  | { progress: Progress.NEEDS_PERSON; stage: Stage.PERSON; cause: PersonCause };
