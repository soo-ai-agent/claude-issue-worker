import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { QueryErrorNotice } from "@/components/query/query-error-notice";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { REPOSITORY } from "@/config/dashboard";
import { addUnsentText } from "@/features/dashboard/utils/unsent-text";
import { PromptComposer } from "@/features/prompt/components/prompt-composer";
import type { PromptOptions } from "@/features/prompt/types";
import { addPromptOptions } from "@/features/prompt/utils/prompt-options";
import { AgentPart } from "@/features/skills/types";
import { EngineMissingNotice } from "@/features/settings/components/engine-missing-notice";
import { isNotFound } from "@/lib/error-message";
import { cancelRun } from "@/lib/github/run";
import { sendMessage, workspaceRunsOptions } from "@/lib/github/workspace";
import { getWritingKey, loadStoredText, saveStoredText } from "@/lib/storage";
import styles from "./workspace-chat.module.css";
import type { WorkflowRun } from "@/types/github";
import type { Workspace } from "@/types/shared";

interface ChatComposerProps {
  workspace: Workspace;
  threadId: string;
  busyRun: WorkflowRun | null;
  isWaitingForRun: boolean;
  onSent: () => void;
  onStartThread: () => void;
}

export function ChatComposer({
  workspace,
  threadId,
  busyRun,
  isWaitingForRun,
  onSent,
  onStartThread,
}: ChatComposerProps) {
  const promptKey = getWritingKey(REPOSITORY, `workspace-prompt:${workspace.name}`);
  const [prompt, setPrompt] = useState(() => loadStoredText(promptKey));
  const queryClient = useQueryClient();
  const send = useMutation({
    mutationFn: sendMessage,
    onMutate: () => {
      changePrompt("");
      return prompt;
    },
    onError: (_error, _message, sentText) => restorePrompt(sentText ?? ""),
    onSettled: () => queryClient.invalidateQueries({ queryKey: workspaceRunsOptions().queryKey }),
  });
  const isWorkflowFileMissing = isNotFound(send.error);

  function changePrompt(text: string) {
    setPrompt(text);
    saveStoredText(promptKey, text);
  }

  // 다른 탭으로 옮긴 뒤에 실패해도 불려, 저장해 둔 글도 함께 되돌린다
  function restorePrompt(sentText: string) {
    setPrompt((typedText) => addUnsentText(typedText, sentText));
    saveStoredText(promptKey, addUnsentText(loadStoredText(promptKey), sentText));
  }

  function submit(options: PromptOptions) {
    const message = { workspace, threadId, prompt: addPromptOptions(prompt.trim(), options) };
    send.mutate(message, { onSuccess: onSent });
  }

  return (
    <div className={styles.composer}>
      <PromptComposer
        part={AgentPart.CHAT}
        label="요청"
        isLabelHidden
        placeholder="무엇을 할까요? 예: README 에 설치 방법을 적어 줘"
        value={prompt}
        onChange={changePrompt}
        hint={<Hint busyRun={busyRun} isWaitingForRun={isWaitingForRun || send.isPending} />}
        canSend={busyRun === null && !isWaitingForRun && !send.isPending}
        onSend={submit}
        onClear={onStartThread}
        actions={busyRun !== null && <StopRunButton run={busyRun} />}
      />
      {isWorkflowFileMissing && <EngineMissingNotice />}
      {send.error !== null && !isWorkflowFileMissing && <QueryErrorNotice error={send.error} />}
    </div>
  );
}

interface HintProps {
  busyRun: WorkflowRun | null;
  isWaitingForRun: boolean;
}

function Hint({ busyRun, isWaitingForRun }: HintProps) {
  if (busyRun !== null) {
    return (
      <>
        이 작업의 실행이 끝나야 보낼 수 있어요. <a href={busyRun.html_url}>GitHub 에서 보기</a>
      </>
    );
  }
  return isWaitingForRun
    ? "실행이 시작되기를 기다려요."
    : "/ 로 명령과 스킬 · 한 번에 몇 분 걸려요.";
}

function StopRunButton({ run }: { run: WorkflowRun }) {
  const [isAsking, setIsAsking] = useState(false);
  const queryClient = useQueryClient();
  const stop = useMutation({
    mutationFn: cancelRun,
    onSettled: () => queryClient.invalidateQueries({ queryKey: workspaceRunsOptions().queryKey }),
  });

  function closeConfirm() {
    setIsAsking(false);
  }

  return (
    <>
      <Button onClick={() => setIsAsking(true)}>멈추기</Button>
      {stop.isError && <QueryErrorNotice error={stop.error} />}
      {isAsking && (
        <ConfirmDialog
          title="실행을 멈출까요?"
          confirmLabel="멈추기"
          isPending={stop.isPending}
          onConfirm={() => stop.mutate(run.id, { onSettled: closeConfirm })}
          onClose={closeConfirm}
        >
          <p>지금 멈추면 이번 차례에 Claude 가 만든 커밋은 브랜치에 남지 않고, 답도 받지 못해요.</p>
        </ConfirmDialog>
      )}
    </>
  );
}
