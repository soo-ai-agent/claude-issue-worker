import type { PersonCause } from "@/features/dashboard/types/person-cause";
import type { Progress } from "@/features/dashboard/types/progress";
import type { Stage } from "@/features/dashboard/types/stage";

export type StageState =
  | { readonly progress: Progress.RUNNING; readonly stage: Stage; readonly since: string }
  | { readonly progress: Progress.WAITING; readonly stage: Stage }
  | { readonly progress: Progress.LIMITED; readonly stage: Stage }
  | { readonly progress: Progress.NEEDS_PERSON; readonly stage: Stage.PERSON; readonly cause: PersonCause };
