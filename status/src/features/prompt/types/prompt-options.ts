import type { PromptChoice } from "@/features/prompt/types/prompt-choice";

export interface PromptOptions extends PromptChoice {
  skills: string[];
}
