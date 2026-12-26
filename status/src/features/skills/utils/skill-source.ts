import { checkSkillsRef } from "@/features/skills/utils/shared-skills";
import type { RankedCandidate } from "@/features/skills/types/ranked-candidate";
import type { RepoCandidate } from "@/features/skills/types/repo-candidate";
import type { VersionChoice } from "@/features/skills/types/version-choice";
import { VersionKind } from "@/features/skills/types/version-kind";

// 후보 목록 한 쪽의 크기. 이만큼 받았으면 GitHub 에 더 있을 수 있다
const PAGE_SIZE: number = 100;
const COMMIT_PATTERN: RegExp = /^[0-9a-f]{40}$/;

/**
 * 후보를 겹치지 않게 모아, 스킬 저장소로 보이는 것을 앞에 둡니다. 그 안에서는 받은 차례(최근 고친 순)를 지킵니다.
 *
 * @param connected - 지금 연결된 저장소. 없으면 빈 글자.
 */
export function rankCandidates(candidates: readonly RepoCandidate[], connected: string): RankedCandidate[] {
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
    ranked.push({ ...candidate, isConnected: isConnected, isLikely: isConnected || repoName.includes("skill") });
  }
  return [
    ...ranked.filter((candidate: RankedCandidate): boolean => candidate.isConnected),
    ...ranked.filter((candidate: RankedCandidate): boolean => candidate.isLikely && !candidate.isConnected),
    ...ranked.filter((candidate: RankedCandidate): boolean => !candidate.isLikely),
  ];
}

/**
 * 사람이 적거나 붙여 넣은 저장소 주소에서 소유자/저장소만 남깁니다.
 * 브라우저 주소(https://github.com/소유자/저장소/...)면 앞의 두 마디만 남기고, 끝의 / 와 .git 을 뗍니다. 모양 검사는 하지 않습니다.
 */
export function repoNameOf(input: string): string {
  const text: string = input.trim();
  const url: RegExpExecArray | null = /^(?:https?:\/\/)?(?:www\.)?github\.com\/([^/?#]+\/[^/?#]+)/i.exec(text);
  return (url === null ? text.replace(/\/+$/, "") : url[1]).replace(/\.git$/i, "");
}

/** 스킬 연결 한 벌(저장소, 버전, 그룹)입니다. */
export interface SkillConnection {
  readonly repo: string;
  readonly ref: string;
  readonly groups: readonly string[];
}

/** 고른 연결이 저장된 것과 같은지 봅니다. 그룹은 차례를 가리지 않고, 저장소를 끄면 버전과 그룹은 보지 않습니다. */
export function isSameConnection(saved: SkillConnection, picked: SkillConnection): boolean {
  if (saved.repo !== picked.repo) {
    return false;
  }
  return picked.repo === "" || (saved.ref === picked.ref && [...saved.groups].sort().join(",") === [...picked.groups].sort().join(","));
}

/**
 * GitHub 검색으로 더 찾을지 정합니다. 받아 둔 목록에 맞는 것이 없거나, 목록이 한 쪽(100개)을 채워 더 있을 수 있을 때만 찾습니다.
 *
 * @param received - 받아 둔 후보 수.
 * @param matched - 그중 찾는 글에 맞는 수.
 */
export function shouldSearchMore(received: number, matched: number): boolean {
  return matched === 0 || received >= PAGE_SIZE;
}

/** 이름에 찾는 글이 든 후보만 남깁니다. 대소문자는 가리지 않습니다. */
export function filterCandidates<T extends RepoCandidate>(candidates: readonly T[], term: string): T[] {
  const needle: string = term.trim().toLowerCase();
  return candidates.filter((candidate: T): boolean => candidate.fullName.toLowerCase().includes(needle));
}

/**
 * GitHub 검색에 보낼 낱말입니다. 저장소 이름에 쓰는 글자만 남겨 검색 조건을 끼워 넣지 못하게 합니다.
 *
 * @returns 두 글자보다 짧으면 빈 글자(검색하지 않음).
 */
export function searchTermOf(term: string): string {
  const cleaned: string = term.replace(/[^A-Za-z0-9_.-]/g, "");
  return cleaned.length < 2 ? "" : cleaned;
}

/** 설정에 적힌 버전 값이 무엇인지 가립니다. 빈 값과 기본 브랜치 이름은 같은 것(늘 최신)입니다. */
export function versionKindOf(value: string, defaultBranch: string, branches: readonly string[], tags: readonly string[]): VersionKind {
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

/**
 * 고를 수 있는 버전을 차례대로 만듭니다: 기본 브랜치, 목록에 없는 지금 값(커밋이나 직접 적은 값), 다른 브랜치, 태그.
 * 엔진이 받지 않는 이름은 뺍니다. 브랜치와 이름이 같은 태그는 브랜치만 남깁니다.
 *
 * @param keep - 목록에 없어도 보여 줄 값(저장된 값, 지금 고른 값).
 */
export function versionChoicesOf(input: {
  readonly defaultBranch: string;
  readonly branches: readonly string[];
  readonly tags: readonly string[];
  readonly keep: readonly string[];
}): VersionChoice[] {
  const isUsable = (name: string): boolean => name !== "" && checkSkillsRef(name) === null;
  const branches: string[] = [...new Set(input.branches)].filter((name: string): boolean => isUsable(name) && name !== input.defaultBranch);
  const tags: string[] = [...new Set(input.tags)]
    .filter((name: string): boolean => isUsable(name) && name !== input.defaultBranch && !branches.includes(name));
  const kept: VersionChoice[] = [...new Set(input.keep)].flatMap((value: string): VersionChoice[] => {
    const kind: VersionKind = versionKindOf(value, input.defaultBranch, branches, tags);
    if (kind !== VersionKind.COMMIT && kind !== VersionKind.CUSTOM) {
      return [];
    }
    return [{ kind: kind, value: value, name: kind === VersionKind.COMMIT ? value.slice(0, 7) : value }];
  });
  return [
    { kind: VersionKind.DEFAULT, value: "", name: input.defaultBranch },
    ...kept,
    ...branches.map((name: string): VersionChoice => ({ kind: VersionKind.BRANCH, value: name, name: name })),
    ...tags.map((name: string): VersionChoice => ({ kind: VersionKind.TAG, value: name, name: name })),
  ];
}
