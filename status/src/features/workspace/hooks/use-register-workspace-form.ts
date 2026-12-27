import { type FormEvent, useState } from "react";

import type { ChangeWorkspaces } from "@/features/workspace/hooks/use-change-workspaces";
import { findWorkspaceProblem } from "@/features/workspace/utils/workspace";
import { makeWorkspace } from "@/features/workspace/utils/workspace-form";

export interface RegisterWorkspaceForm {
  readonly name: string;
  readonly branch: string;
  readonly folder: string;
  readonly changeName: (name: string) => void;
  readonly changeBranch: (branch: string) => void;
  readonly changeFolder: (folder: string) => void;
  readonly problem: string | null;
  readonly submit: (event: FormEvent<HTMLFormElement>) => void;
}

export function useRegisterWorkspaceForm(defaultBranch: string, baseBranch: string, change: ChangeWorkspaces): RegisterWorkspaceForm {
  const [name, setName] = useState("");
  const [branch, setBranch] = useState("");
  const [folder, setFolder] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  function clearName() {
    setName("");
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const workspace = makeWorkspace(name, branch, folder);
    const found = findWorkspaceProblem(workspace, defaultBranch, baseBranch);
    setProblem(found);
    if (found === null) {
      change.register.mutate(workspace, { onSuccess: clearName });
    }
  }

  return { name: name, branch: branch, folder: folder, changeName: setName, changeBranch: setBranch, changeFolder: setFolder, problem: problem, submit: submit };
}
