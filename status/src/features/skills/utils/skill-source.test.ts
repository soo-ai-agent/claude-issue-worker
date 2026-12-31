import { expect, test } from "vitest";

import { filterCandidates, isSameConnection, sortCandidates, readRepoName, cleanSearchTerm, shouldSearchMore, makeVersionChoices, getVersionKind, isPinnedToCommit, shortenRef } from "./skill-source";
import type { RankedCandidate } from "@/features/skills/types/ranked-candidate";
import type { RepoCandidate } from "@/features/skills/types/repo-candidate";
import type { VersionChoice } from "@/features/skills/types/version-choice";
import { VersionKind } from "@/features/skills/types/version-kind";

const SHA: string = "f21d7ef0123456789abcdef0123456789abcdef0";

function candidate(fullName: string): RepoCandidate {
  return { fullName, description: "", isPrivate: false, updatedAt: "" };
}

test("연결된 저장소, 이름에 skill 이 든 저장소, 나머지 차례로 두고 겹친 것은 한 번만 남긴다", (): void => {
  const ranked: RankedCandidate[] = sortCandidates(["me/app", "me/Agent-Skills", "org/docs", "Me/App", "skillful/web", "org/Connected"].map(candidate), "org/connected");
  expect(ranked.map((row: RankedCandidate): string => row.fullName)).toEqual(["org/Connected", "me/Agent-Skills", "me/app", "org/docs", "skillful/web"]);
  expect(ranked.map((row: RankedCandidate): boolean => row.isLikelySkillRepo)).toEqual([true, true, false, false, false]);
  expect(ranked[0].isConnected).toBe(true);
});

test("찾는 글은 대소문자를 가리지 않고 이름의 일부로 거른다", (): void => {
  const rows: RepoCandidate[] = ["me/agent-skills", "me/app"].map(candidate);
  expect(filterCandidates(rows, " SKILL ").map((row: RepoCandidate): string => row.fullName)).toEqual(["me/agent-skills"]);
  expect(filterCandidates(rows, "")).toHaveLength(2);
});

test("검색 낱말은 저장소 이름 글자만 남기고, 두 글자보다 짧으면 검색하지 않는다", (): void => {
  expect(cleanSearchTerm("skills user:evil")).toBe("skillsuserevil");
  expect(cleanSearchTerm("a b")).toBe("ab");
  expect(cleanSearchTerm("스 a")).toBe("");
});

test("버전 값은 기본 브랜치, 다른 브랜치, 태그, 커밋, 직접 적은 값으로 가린다", (): void => {
  const kindOf = (value: string): VersionKind => getVersionKind(value, "main", ["main", "next"], ["v1"]);
  expect(["", "main", "next", "v1", SHA, "f21d7ef"].map(kindOf)).toEqual([VersionKind.DEFAULT, VersionKind.DEFAULT, VersionKind.BRANCH, VersionKind.TAG, VersionKind.COMMIT, VersionKind.CUSTOM]);
});

test("최신 커밋이나 최신 커밋을 가리키는 태그로 고정했으면 최신이다", (): void => {
  const tags = [
    { name: "v1", sha: "old" },
    { name: "v2", sha: SHA },
  ];
  expect([SHA, "v2", "v1", "next"].map((ref: string): boolean => isPinnedToCommit(ref, SHA, tags))).toEqual([true, true, false, false]);
});

test("버전 보기는 기본 브랜치, 목록에 없는 지금 값, 다른 브랜치, 태그 차례이고 엔진이 받지 않는 이름은 뺀다", (): void => {
  const choices: VersionChoice[] = makeVersionChoices({
    defaultBranch: "main",
    branches: ["main", "next", "bad name", "a..b"],
    tags: ["v1", "next", "v1", "main"],
    keep: [SHA, "", "next", SHA, "f21d7ef"],
  });
  expect(choices).toEqual([
    { kind: VersionKind.DEFAULT, value: "", name: "main" },
    { kind: VersionKind.COMMIT, value: SHA, name: "f21d7ef" },
    { kind: VersionKind.CUSTOM, value: "f21d7ef", name: "f21d7ef" },
    { kind: VersionKind.BRANCH, value: "next", name: "next" },
    { kind: VersionKind.TAG, value: "v1", name: "v1" },
  ]);
});

test("붙여 넣은 GitHub 주소에서 소유자/저장소만 남긴다", (): void => {
  expect(
    [
      "https://github.com/soo-ai-agent/agent-skills",
      "http://www.github.com/me/app/",
      "github.com/me/app.git",
      " me/app ",
      "https://github.com/me/app?tab=readme#top",
      "https://github.com/me/app/tree/main",
    ].map(readRepoName),
  ).toEqual(["soo-ai-agent/agent-skills", "me/app", "me/app", "me/app", "me/app", "me/app"]);
});

test("저장된 연결과 고른 연결은 저장소, 버전, 그룹(차례 무관)이 같아야 같다", (): void => {
  const saved = { repo: "me/skills", ref: SHA, groups: ["common", "web"] };
  expect(isSameConnection(saved, { ...saved, groups: ["web", "common"] })).toBe(true);
  expect(isSameConnection(saved, { ...saved, ref: "" })).toBe(false);
  expect(isSameConnection(saved, { ...saved, groups: ["web"] })).toBe(false);
  expect(isSameConnection(saved, { ...saved, repo: "" })).toBe(false);
  expect(isSameConnection({ repo: "", ref: "", groups: [] }, { repo: "", ref: "v1", groups: ["web"] })).toBe(true);
});

test("GitHub 검색은 목록에 맞는 것이 없거나 목록이 한 쪽을 채웠을 때만 보낸다", (): void => {
  expect([shouldSearchMore(30, 0), shouldSearchMore(30, 1), shouldSearchMore(100, 1), shouldSearchMore(0, 0)]).toEqual([true, false, true, true]);
});

test("커밋 sha 는 앞 7자리로 줄이고 브랜치나 태그 이름은 그대로 둔다", (): void => {
  expect(shortenRef("0123456789abcdef0123456789abcdef01234567")).toBe("0123456");
  expect(shortenRef("main")).toBe("main");
});
