import type { UseMutationResult } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";

import { useSendMessage } from "@/features/workspace/hooks/use-send-message";
import { isNotFound } from "@/lib/error-message";
import type { Message } from "@/types/message";
import type { Workspace } from "@/types/workspace";

/** 보내기에 실패한 까닭입니다. 띄울 워크플로가 없으면 토큰이 아니라 설치를 안내해요. */
export type SendFailure =
  | { readonly kind: "none" }
  | { readonly kind: "no-workflow" }
  | { readonly kind: "other"; readonly error: Error };

/** 요청을 적어 보내는 칸의 입력값과 보내기 동작입니다. */
export interface ChatComposer {
  readonly prompt: string;
  readonly changePrompt: (prompt: string) => void;
  readonly submit: (event: FormEvent<HTMLFormElement>) => void;
  readonly isSending: boolean;
  readonly failure: SendFailure;
}

function failureOf(error: Error | null): SendFailure {
  if (error === null) {
    return { kind: "none" };
  }
  return isNotFound(error) ? { kind: "no-workflow" } : { kind: "other", error: error };
}

/**
 * @param onSent - 보내기가 끝난 뒤 그 화면이 할 일(보낸 대화 기억하기).
 */
export function useChatComposer(workspace: Workspace, threadId: string, onSent: () => void): ChatComposer {
  const [prompt, setPrompt] = useState<string>("");
  const send: UseMutationResult<void, Error, Message> = useSendMessage();

  function finish(): void {
    setPrompt("");
    onSent();
  }

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    send.mutate({ workspace: workspace, threadId: threadId, prompt: prompt.trim() }, { onSuccess: finish });
  }

  return { prompt: prompt, changePrompt: setPrompt, submit: submit, isSending: send.isPending, failure: failureOf(send.error) };
}
