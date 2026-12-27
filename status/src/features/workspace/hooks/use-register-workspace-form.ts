import { type FormEvent, useState } from "react";

import type { ChangeWorkspaces } from "@/features/workspace/hooks/use-change-workspaces";
import { findWorkspaceProblem } from "@/features/workspace/utils/workspace";
import { makeWorkspace } from "@/features/workspace/utils/workspace-form";

export interface RegisterWorkspaceForm {
  name: string;
  branch: string;
  folder: string;
  changeName: (name: string) => void;
  changeBranch: (branch: string) => void;
  changeFolder: (folder: string) => void;
  problem: string | null;
  submit: (event: FormEvent<HTMLFormElement>) => void;
}

export function useRegisterWorkspaceForm(
  defaultBranch: string,
  baseBranch: string,
  change: ChangeWorkspaces,
): RegisterWorkspaceForm {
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

  return {
    name,
    branch,
    folder,
    changeName: setName,
    changeBranch: setBranch,
    changeFolder: setFolder,
    problem,
    submit,
  };
}
