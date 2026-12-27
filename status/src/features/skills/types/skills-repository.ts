import type { Repository } from "@/types/github/repository";

export interface SkillsRepository {
  repository: Repository;
  headSha: string;
}
