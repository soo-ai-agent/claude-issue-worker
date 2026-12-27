import { useState } from "react";
import { useLocation } from "react-router-dom";

import { useCreateComment } from "@/features/dashboard/hooks/use-create-comment";

export interface CommentFormView {
  readonly body: string;
  readonly changeBody: (body: string) => void;
  readonly canSubmit: boolean;
  readonly submit: () => void;
  readonly error: Error | null;
  readonly scrollRequestKey: string | null;
}

export function useCommentForm(issueNumber: number): CommentFormView {
  const [body, setBody] = useState("");
  const creation = useCreateComment(issueNumber);
  const location = useLocation();

  function submit() {
    creation.mutate(body.trim(), { onSuccess: () => setBody("") });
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
