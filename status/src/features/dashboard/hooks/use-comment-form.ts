import type { UseMutationResult } from "@tanstack/react-query";
import { useState } from "react";
import { type Location, useLocation } from "react-router-dom";

import { useCreateComment } from "@/features/dashboard/hooks/use-create-comment";
import type { ToCommentState } from "@/features/dashboard/types/to-comment-state";
import type { Comment } from "@/types/github/comment";

export interface CommentFormView {
  readonly body: string;
  readonly changeBody: (body: string) => void;
  readonly canSubmit: boolean;
  readonly submit: () => void;
  readonly error: Error | null;
  readonly scrollRequestKey: string | null;
}

export function useCommentForm(issueNumber: number): CommentFormView {
  const [body, setBody] = useState<string>("");
  const creation: UseMutationResult<Comment, Error, string> = useCreateComment(issueNumber);
  const location: Location<ToCommentState | null> = useLocation();

  function submit(): void {
    creation.mutate(body.trim(), { onSuccess: (): void => setBody("") });
  }

  return {
    body: body,
    changeBody: setBody,
    canSubmit: !creation.isPending && body.trim() !== "",
    submit: submit,
    error: creation.error,
    scrollRequestKey: location.state?.toComment === true ? location.key : null,
  };
}
