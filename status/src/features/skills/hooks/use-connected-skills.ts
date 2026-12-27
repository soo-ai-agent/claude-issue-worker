import { useSkillsConnection } from "@/features/skills/hooks/use-skills-connection";
import type { ConnectedSkills, SkillsUnavailableView } from "@/features/skills/types";

export type ConnectedSkillsView =
  SkillsUnavailableView | { status: "success"; connected: ConnectedSkills };

export function useConnectedSkills(): ConnectedSkillsView {
  const connection = useSkillsConnection();
  const { repo, readRef, repository, shared } = connection.source;

  if (repo === "") {
    return { status: "disconnected", message: "저장소를 연결하면 스킬을 보고 고칠 수 있어요." };
  }
  if (repository.status === "pending") {
    return { status: "pending" };
  }
  if (repository.status === "error") {
    return { status: "error", error: repository.error };
  }
  if (repository.data === null) {
    return {
      status: "disconnected",
      message: `${repo} 저장소를 읽지 못했어요. 연결을 다시 확인해 주세요.`,
    };
  }
  if (shared.status === "pending") {
    return { status: "pending" };
  }
  if (shared.status === "error") {
    return { status: "error", error: shared.error };
  }
  return {
    status: "success",
    connected: {
      values: connection.settings.status === "success" ? connection.settings.data : {},
      repo,
      readRef,
      defaultBranch: repository.data.repository.default_branch,
      canWrite: repository.data.repository.permissions?.push === true,
      skills: shared.data,
    },
  };
}
