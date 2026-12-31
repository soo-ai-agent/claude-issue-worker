import type { Repository } from "@/types/github/repository";
import { useSkillsConnection, type SkillsConnection } from "@/features/skills/hooks/use-skills-connection";
import type { SharedSkill } from "@/features/skills/types/shared-skill";
import type { SkillsUnavailableView } from "@/features/skills/types/skills-unavailable-view";

export interface ConnectedSkills {
  status: "success";
  repo: string;
  readRef: string;
  defaultBranch: string;
  canWrite: boolean;
  skills: SharedSkill[];
}

export function useConnectedSkills(): SkillsUnavailableView | ConnectedSkills {
  const { repo, readRef, repository, shared }: SkillsConnection = useSkillsConnection();

  if (repo === "") {
    return { status: "disconnected", message: "저장소를 연결하면 스킬을 보고 고칠 수 있어요." };
  }
  if (repository.status !== "success") {
    return repository;
  }
  if (repository.data === null) {
    return {
      status: "disconnected",
      message: `${repo} 저장소를 읽지 못했어요. 연결을 다시 확인해 주세요.`,
    };
  }
  if (shared.status !== "success") {
    return shared;
  }
  const { default_branch: defaultBranch, permissions }: Repository = repository.data.repository;
  return {
    status: "success",
    repo,
    readRef,
    defaultBranch,
    canWrite: permissions?.push === true,
    skills: shared.data,
  };
}
