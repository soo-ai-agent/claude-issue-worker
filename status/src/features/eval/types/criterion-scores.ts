import type { Criterion } from "@/features/eval/types/criterion";

export type CriterionScores = Partial<Record<Criterion, number | null>>;
