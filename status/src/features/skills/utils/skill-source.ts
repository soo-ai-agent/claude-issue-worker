import { hasSameNames, isRefName } from "@/features/skills/utils/shared-skills";
import type { RankedCandidate } from "@/features/skills/types/ranked-candidate";
import type { RepoCandidate } from "@/features/skills/types/repo-candidate";
import type { SkillConnection } from "@/features/skills/types/skill-connection";
import type { VersionChoice } from "@/features/skills/types/version-choice";
import { VersionKind } from "@/features/skills/types/version-kind";
import type { VersionTag } from "@/features/skills/types/version-tag";

export const CANDIDATE_PAGE_SIZE: number = 100;
const COMMIT_PATTERN: RegExp = /^[0-9a-f]{40}$/;
// 예: https://github.com/soo-ai-agent/agent-skills
const GITHUB_URL_PATTERN: RegExp = /^(?:https?:\/\/)?(?:www\.)?github\.com\/([^/?#]+\/[^/?#]+)/i;
// 예: 빈칸, :
const NOT_REPO_NAME_LETTERS: RegExp = /[^A-Za-z0-9_.-]/g;

export function sortCandidates(candidates: readonly RepoCandidate[], connected: string): RankedCandidate[] {
  const connectedRows: RankedCandidate[] = [];
  const likelyRows: RankedCandidate[] = [];
  const otherRows: RankedCandidate[] = [];
  const seenNames: Set<string> = new Set<string>();
  for (const candidate of candidates) {
    const fullName: string = candidate.fullName.toLowerCase();
    if (seenNames.has(fullName)) {
      continue;
    }
    seenNames.add(fullName);
    const repoName: string = fullName.slice(fullName.indexOf("/") + 1);
    if (fullName === connected.toLowerCase()) {
      connectedRows.push({ ...candidate, isConnected: true, isLikelySkillRepo: true });
    } else if (repoName.includes("skill")) {
      likelyRows.push({ ...candidate, isConnected: false, isLikelySkillRepo: true });
    } else {
      otherRows.push({ ...candidate, isConnected: false, isLikelySkillRepo: false });
    }
  }
  return [...connectedRows, ...likelyRows, ...otherRows];
}

export function filterCandidates<T extends RepoCandidate>(candidates: readonly T[], term: string): T[] {
  const word: string = term.trim().toLowerCase();
  return candidates.filter((candidate: T): boolean => candidate.fullName.toLowerCase().includes(word));
}

export function shouldSearchMore(receivedCount: number, matchedCount: number): boolean {
  return matchedCount === 0 || receivedCount >= CANDIDATE_PAGE_SIZE;
}

// user: 같은 검색 조건을 끼워 넣지 못하게 저장소 이름에 쓰는 글자만 남긴다
export function cleanSearchTerm(term: string): string {
  const cleaned: string = term.replace(NOT_REPO_NAME_LETTERS, "");
  return cleaned.length < 2 ? "" : cleaned;
}

export function readRepoName(input: string): string {
  const text: string = input.trim();
  const url: RegExpExecArray | null = GITHUB_URL_PATTERN.exec(text);
  const name: string = url === null ? text.replace(/\/+$/, "") : url[1];
  return name.replace(/\.git$/i, "");
}

export function isSameConnection(saved: SkillConnection, picked: SkillConnection): boolean {
  if (saved.repo !== picked.repo) {
    return false;
  }
  if (picked.repo === "") {
    return true;
  }
  return saved.ref === picked.ref && hasSameNames(saved.groups, picked.groups);
}

export function getVersionKind(value: string, defaultBranch: string, branches: readonly string[], tags: readonly string[]): VersionKind {
  if (value === "" || value === defaultBranch) {
    return VersionKind.DEFAULT;
  }
  if (branches.includes(value)) {
    return VersionKind.BRANCH;
  }
  if (tags.includes(value)) {
    return VersionKind.TAG;
  }
  return COMMIT_PATTERN.test(value) ? VersionKind.COMMIT : VersionKind.CUSTOM;
}

export function isPinnedToCommit(ref: string, sha: string, tags: readonly VersionTag[]): boolean {
  const pinnedTag: VersionTag | undefined = tags.find((tag: VersionTag): boolean => tag.name === ref);
  return ref === sha || pinnedTag?.sha === sha;
}

interface VersionInputs {
  defaultBranch: string;
  branches: string[];
  tags: string[];
  keep: string[];
}

export function makeVersionChoices(inputs: VersionInputs): VersionChoice[] {
  const { defaultBranch, keep }: VersionInputs = inputs;

  function isOtherVersion(name: string): boolean {
    return name !== defaultBranch && isRefName(name);
  }

  const branches: string[] = [...new Set(inputs.branches)].filter(isOtherVersion);
  const otherTags: string[] = [...new Set(inputs.tags)].filter(isOtherVersion);
  const tags: string[] = otherTags.filter((name: string): boolean => !branches.includes(name));

  const choices: VersionChoice[] = [{ kind: VersionKind.DEFAULT, value: "", name: defaultBranch }];
  for (const value of new Set(keep)) {
    const kind: VersionKind = getVersionKind(value, defaultBranch, branches, tags);
    if (kind === VersionKind.COMMIT || kind === VersionKind.CUSTOM) {
      choices.push({ kind, value, name: shortenRef(value) });
    }
  }
  for (const name of branches) {
    choices.push({ kind: VersionKind.BRANCH, value: name, name });
  }
  for (const name of tags) {
    choices.push({ kind: VersionKind.TAG, value: name, name });
  }
  return choices;
}

export function shortenRef(ref: string): string {
  return COMMIT_PATTERN.test(ref) ? ref.slice(0, 7) : ref;
}
