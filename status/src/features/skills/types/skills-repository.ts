import type { Repository } from "@/types/github/repository";

export interface SkillsRepository {
  readonly repository: Repository;
  readonly headSha: string;
}
