import type { UseMutationResult } from "@tanstack/react-query";
import { type FormEvent, useState } from "react";

import { useSendMessage } from "@/features/workspace/hooks/use-send-message";
import { isNotFound } from "@/lib/error-message";
import type { Message } from "@/types/message";
import type { Workspace } from "@/types/workspace";

export type SendFailure =
  | { readonly kind: "none" }
  | { readonly kind: "no-workflow" }
  | { readonly kind: "other"; readonly error: Error };

export interface ChatComposer {
  readonly prompt: string;
  readonly changePrompt: (prompt: string) => void;
  readonly submit: (event: FormEvent<HTMLFormElement>) => void;
  readonly isSending: boolean;
  readonly failure: SendFailure;
}

function getSendFailure(error: Error | null): SendFailure {
  if (error === null) {
    return { kind: "none" };
  }
  return isNotFound(error) ? { kind: "no-workflow" } : { kind: "other", error: error };
}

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

  return { prompt: prompt, changePrompt: setPrompt, submit: submit, isSending: send.isPending, failure: getSendFailure(send.error) };
}
