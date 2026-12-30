// 프롬프트 칸에서 고른 모델과 노력. 화면을 옮겨도 그대로 남고, 여러 칸이 같은 것을 쓴다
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

// 저장한 글의 모양: "opus high". 고르지 않은 쪽은 비어 있다
function loadChoice(): PromptChoice {
  const [model = "", effort = ""] = loadStoredText(CHOICE_KEY).split(" ");
  return {
    model: isModelName(model) ? model : NO_CHOICE.model,
    effort: isEffort(effort) ? effort : NO_CHOICE.effort,
  };
}
