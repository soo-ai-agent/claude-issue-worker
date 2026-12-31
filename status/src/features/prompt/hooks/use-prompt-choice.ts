import { useSyncExternalStore } from "react";

import { REPOSITORY } from "@/config/dashboard";
import type { PromptChoice } from "@/features/prompt/types";
import { NO_CHOICE, isEffort, isModelName } from "@/features/prompt/utils/prompt-options";
import { loadStoredText, saveStoredText } from "@/lib/storage";

const CHOICE_KEY = `claude-dashboard-prompt-choice:${REPOSITORY}`;

let choice = loadChoice();
const listeners = new Set<() => void>();

export function usePromptChoice(): PromptChoice {
  return useSyncExternalStore(subscribe, getChoice, getChoice);
}

export function changePromptChoice(change: Partial<PromptChoice>) {
  choice = { ...choice, ...change };
  saveStoredText(CHOICE_KEY, `${choice.model} ${choice.effort}`);
  listeners.forEach((listener) => listener());
}

function getChoice(): PromptChoice {
  return choice;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function loadChoice(): PromptChoice {
  const [model = "", effort = ""] = loadStoredText(CHOICE_KEY).split(" ");
  return {
    model: isModelName(model) ? model : NO_CHOICE.model,
    effort: isEffort(effort) ? effort : NO_CHOICE.effort,
  };
}
