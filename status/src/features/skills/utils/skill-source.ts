// 「저장소」 화면의 계산. 고를 저장소를 늘어놓고, 고를 버전(브랜치, 태그, 커밋)을 만든다
import { checkSkillsRef, hasSameNames } from "@/features/skills/utils/shared-skills";
import {
  type RankedCandidate,
  type RepoCandidate,
  type VersionChoice,
  VersionKind,
} from "@/features/skills/types";

// 저장소 목록을 한 번에 받는 수
const PAGE_SIZE = 100;
// 줄이지 않은 커밋 번호
const COMMIT_PATTERN = /^[0-9a-f]{40}$/;
// 예: https://github.com/soo-ai-agent/agent-skills
const GITHUB_URL_PATTERN = /^(?:https?:\/\/)?(?:www\.)?github\.com\/([^/?#]+\/[^/?#]+)/i;

// 연결된 저장소, 이름에 skill 이 든 저장소, 나머지 차례로 늘어놓는다
export function sortCandidates(candidates: RepoCandidate[], connected: string): RankedCandidate[] {
  const connectedRows: RankedCandidate[] = [];
  const likelyRows: RankedCandidate[] = [];
  const otherRows: RankedCandidate[] = [];
  const seenNames = new Set<string>();
  for (const candidate of candidates) {
    const fullName = candidate.fullName.toLowerCase();
    if (seenNames.has(fullName)) {
      continue;
    }
    seenNames.add(fullName);
    const repoName = fullName.slice(fullName.indexOf("/") + 1);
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

export function filterCandidates<T extends RepoCandidate>(candidates: T[], term: string): T[] {
  const word = term.trim().toLowerCase();
  return candidates.filter((candidate) => candidate.fullName.toLowerCase().includes(word));
}

// 받아 둔 목록에 없거나 목록이 한 쪽을 꽉 채워 더 있을 수 있으면 GitHub 에서 더 찾는다
export function shouldSearchMore(receivedCount: number, matchedCount: number): boolean {
  return matchedCount === 0 || receivedCount >= PAGE_SIZE;
}

// user: 같은 검색 조건을 끼워 넣지 못하게 저장소 이름에 쓰는 글자만 남긴다
export function cleanSearchTerm(term: string): string {
  const cleaned = term.replace(/[^A-Za-z0-9_.-]/g, "");
  return cleaned.length < 2 ? "" : cleaned;
}

// 붙여 넣은 GitHub 주소에서 소유자/저장소만 남긴다
export function readRepoName(input: string): string {
  const text = input.trim();
  const url = GITHUB_URL_PATTERN.exec(text);
  const name = url === null ? text.replace(/\/+$/, "") : url[1];
  return name.replace(/\.git$/i, "");
}

interface SkillConnection {
  repo: string;
  ref: string;
  groups: string[];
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

export function getVersionKind(
  value: string,
  defaultBranch: string,
  branches: string[],
  tags: string[],
): VersionKind {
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

interface VersionInputs {
  defaultBranch: string;
  branches: string[];
  tags: string[];
  // 브랜치나 태그 목록에 없어도 보여 줄 값. 저장된 버전과 지금 고른 버전이다
  keep: string[];
}

// 기본 브랜치, 목록에 없는 지금 값, 다른 브랜치, 태그 차례로 늘어놓는다
export function makeVersionChoices(inputs: VersionInputs): VersionChoice[] {
  const { defaultBranch, keep } = inputs;

  function isOtherVersion(name: string) {
    return name !== "" && name !== defaultBranch && checkSkillsRef(name) === null;
  }

  const branches = [...new Set(inputs.branches)].filter(isOtherVersion);
  const otherTags = [...new Set(inputs.tags)].filter(isOtherVersion);
  const tags = otherTags.filter((name) => !branches.includes(name));

  const choices: VersionChoice[] = [{ kind: VersionKind.DEFAULT, value: "", name: defaultBranch }];
  for (const value of new Set(keep)) {
    const kind = getVersionKind(value, defaultBranch, branches, tags);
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

// 커밋 번호는 앞 7자리만 보여 주고, 브랜치나 태그 이름은 그대로 둔다
export function shortenRef(ref: string): string {
  return COMMIT_PATTERN.test(ref) ? ref.slice(0, 7) : ref;
}
