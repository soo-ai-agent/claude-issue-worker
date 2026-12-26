import { checkSkillsRef } from "@/features/skills/utils/shared-skills";
import { shortenRef } from "@/features/skills/utils/short-ref";
import type { RankedCandidate } from "@/features/skills/types/ranked-candidate";
import type { RepoCandidate } from "@/features/skills/types/repo-candidate";
import type { VersionChoice } from "@/features/skills/types/version-choice";
import { VersionKind } from "@/features/skills/types/version-kind";

const PAGE_SIZE: number = 100;
const COMMIT_PATTERN: RegExp = /^[0-9a-f]{40}$/;
const GITHUB_URL_PATTERN: RegExp = /^(?:https?:\/\/)?(?:www\.)?github\.com\/([^/?#]+\/[^/?#]+)/i;

export function sortCandidates(candidates: readonly RepoCandidate[], connected: string): RankedCandidate[] {
  const seen: Set<string> = new Set();
  const ranked: RankedCandidate[] = [];
  for (const candidate of candidates) {
    const key: string = candidate.fullName.toLowerCase();
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    const isConnected: boolean = key === connected.toLowerCase();
    const repoName: string = key.slice(key.indexOf("/") + 1);
    ranked.push({ ...candidate, isConnected: isConnected, isLikelySkillRepo: isConnected || repoName.includes("skill") });
  }
  return [
    ...ranked.filter((candidate: RankedCandidate): boolean => candidate.isConnected),
    ...ranked.filter((candidate: RankedCandidate): boolean => candidate.isLikelySkillRepo && !candidate.isConnected),
    ...ranked.filter((candidate: RankedCandidate): boolean => !candidate.isLikelySkillRepo),
  ];
}

export function readRepoName(input: string): string {
  const text: string = input.trim();
  const url: RegExpExecArray | null = GITHUB_URL_PATTERN.exec(text);
  const name: string = url === null ? text.replace(/\/+$/, "") : url[1];
  return name.replace(/\.git$/i, "");
}

export interface SkillConnection {
  readonly repo: string;
  readonly ref: string;
  readonly groups: readonly string[];
}

function hasSameNames(left: readonly string[], right: readonly string[]): boolean {
  return left.toSorted().join(",") === right.toSorted().join(",");
}

export function isSameConnection(saved: SkillConnection, picked: SkillConnection): boolean {
  if (saved.repo !== picked.repo) {
    return false;
  }
  return picked.repo === "" || (saved.ref === picked.ref && hasSameNames(saved.groups, picked.groups));
}

export function shouldSearchMore(receivedCount: number, matchedCount: number): boolean {
  return matchedCount === 0 || receivedCount >= PAGE_SIZE;
}

export function filterCandidates<T extends RepoCandidate>(candidates: readonly T[], term: string): T[] {
  const needle: string = term.trim().toLowerCase();
  return candidates.filter((candidate: T): boolean => candidate.fullName.toLowerCase().includes(needle));
}

// user: 같은 검색 조건을 끼워 넣지 못하게 저장소 이름에 쓰는 글자만 남긴다
export function cleanSearchTerm(term: string): string {
  const cleaned: string = term.replace(/[^A-Za-z0-9_.-]/g, "");
  return cleaned.length < 2 ? "" : cleaned;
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

export function makeVersionChoices(input: {
  readonly defaultBranch: string;
  readonly branches: readonly string[];
  readonly tags: readonly string[];
  readonly keep: readonly string[];
}): VersionChoice[] {
  const isOtherVersion = (name: string): boolean => name !== "" && name !== input.defaultBranch && checkSkillsRef(name) === null;
  const branches: string[] = [...new Set(input.branches)].filter(isOtherVersion);
  const tags: string[] = [...new Set(input.tags)].filter((name: string): boolean => isOtherVersion(name) && !branches.includes(name));
  const kept: VersionChoice[] = [...new Set(input.keep)].flatMap((value: string): VersionChoice[] => {
    const kind: VersionKind = getVersionKind(value, input.defaultBranch, branches, tags);
    if (kind !== VersionKind.COMMIT && kind !== VersionKind.CUSTOM) {
      return [];
    }
    return [{ kind: kind, value: value, name: shortenRef(value) }];
  });
  return [
    { kind: VersionKind.DEFAULT, value: "", name: input.defaultBranch },
    ...kept,
    ...branches.map((name: string): VersionChoice => ({ kind: VersionKind.BRANCH, value: name, name: name })),
    ...tags.map((name: string): VersionChoice => ({ kind: VersionKind.TAG, value: name, name: name })),
  ];
}
