import type { PersonCause } from "@/features/dashboard/types/person-cause";
import type { Progress } from "@/features/dashboard/types/progress";
import type { Stage } from "@/features/dashboard/types/stage";

/** 이슈가 지금 어디에 있는지입니다. 도는 실행이 있으면 Running, 사람이 봐야 하면 NeedsPerson, 사용량 한도로 쉬면 Limited 입니다. */
export type StageState =
  | { readonly progress: Progress.RUNNING; readonly stage: Stage; readonly since: string }
  | { readonly progress: Progress.WAITING; readonly stage: Stage }
  | { readonly progress: Progress.LIMITED; readonly stage: Stage }
  | { readonly progress: Progress.NEEDS_PERSON; readonly stage: Stage.PERSON; readonly cause: PersonCause };
