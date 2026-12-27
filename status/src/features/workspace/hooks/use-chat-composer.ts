import { type FormEvent, useState } from "react";

import { useSendMessage } from "@/features/workspace/hooks/use-send-message";
import { isNotFound } from "@/lib/error-message";
import type { Workspace } from "@/types/workspace";

export type SendFailure =
  { kind: "none" } | { kind: "no-workflow" } | { kind: "other"; error: Error };

export interface ChatComposer {
  prompt: string;
  changePrompt: (prompt: string) => void;
  submit: (event: FormEvent<HTMLFormElement>) => void;
  isSending: boolean;
  failure: SendFailure;
}

function getSendFailure(error: Error | null): SendFailure {
  if (error === null) {
    return { kind: "none" };
  }
  return isNotFound(error) ? { kind: "no-workflow" } : { kind: "other", error };
}

export function useChatComposer(
  workspace: Workspace,
  threadId: string,
  onSent: () => void,
): ChatComposer {
  const [prompt, setPrompt] = useState("");
  const send = useSendMessage();

  function finish() {
    setPrompt("");
    onSent();
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    send.mutate({ workspace, threadId, prompt: prompt.trim() }, { onSuccess: finish });
  }

  return {
    prompt,
    changePrompt: setPrompt,
    submit,
    isSending: send.isPending,
    failure: getSendFailure(send.error),
  };
}
