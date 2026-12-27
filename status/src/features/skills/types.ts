import type { Repository } from "@/types/github";

// 받는 중, 실패, 받음 가운데 하나
export type Loaded<T> =
  { status: "pending" } | { status: "error"; error: Error } | { status: "success"; data: T };

// 스킬을 보여 줄 수 없는 까닭. 받는 중이거나, 실패했거나, 저장소를 연결하지 않았다
export type SkillsUnavailableView =
  | { status: "pending" }
  | { status: "error"; error: Error }
  | { status: "disconnected"; message: string };

// ── 스킬 저장소와 그 안의 스킬 ──

export interface SkillsRepository {
  repository: Repository;
  // 기본 브랜치의 마지막 커밋. 커밋이 없는 빈 저장소면 빈 글자다
  headSha: string;
}

export interface SharedSkillEntry {
  group: string;
  name: string;
  // 스킬 폴더. 예: skills/common/commit
  path: string;
}

export interface SharedSkill extends SharedSkillEntry {
  description: string;
  // SKILL.md 의 글. 읽지 못했으면 빈 글자다
  text: string;
}

export enum SkillAction {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
}

// PR 하나로 올릴 내용
export interface SkillChange {
  repo: string;
  action: SkillAction;
  group: string;
  name: string;
  files: { path: string; text: string }[];
}

// ── 역할마다 늘 읽을 스킬 ──

export enum SkillSource {
  // 작업 저장소에 든 스킬
  LOCAL = "local",
  // 연결한 스킬 저장소의 스킬
  SHARED = "shared",
}

export interface SkillRow {
  name: string;
  description: string;
  source: SkillSource;
  // 이름이 같은 공유 스킬 대신 쓰는 로컬 스킬이면 참이다
  overridesShared: boolean;
}

export interface SelectedSkill {
  name: string;
  // 설정에는 적혔지만 지금 목록에 없는 스킬이면 null 이다
  row: SkillRow | null;
}

// ── 저장소와 버전 고르기 ──

export interface RepoCandidate {
  fullName: string;
  description: string;
  isPrivate: boolean;
  updatedAt: string;
}

export interface RankedCandidate extends RepoCandidate {
  isLikelySkillRepo: boolean;
  isConnected: boolean;
}

export enum VersionKind {
  DEFAULT = "default",
  BRANCH = "branch",
  TAG = "tag",
  COMMIT = "commit",
  CUSTOM = "custom",
}

export interface VersionChoice {
  kind: VersionKind;
  // 설정에 적을 값. 기본 브랜치를 따라가면 빈 글자다
  value: string;
  // 화면에 보일 이름
  name: string;
}

// ── 분류: 용어집으로 스킬을 나누고 추천한다 ──

export interface OntologyInputs {
  // 스킬 저장소의 vocabulary.yml. 파일이 없으면 null 이다
  vocabularyText: string | null;
  signals: ProjectSignals;
}

// 작업 저장소가 무엇으로 만들어졌는지 알려 주는 것들
export interface ProjectSignals {
  paths: string[];
  dependencies: string[];
  buildText: string;
}

export interface Vocabulary {
  terms: Term[];
}

export interface Term {
  id: string;
  label: string;
  description: string;
  parentIds: string[];
  aliases: string[];
  // 어느 저장소에나 늘 붙는 용어
  isAlways: boolean;
  detect: DetectRule | null;
}

// 저장소에서 용어를 찾는 규칙. 파일 이름, 의존성 이름, 파일 이름의 끝(.kt)
export interface DetectRule {
  files: string[];
  deps: string[];
  ext: string[];
}

export interface SkillNode {
  group: string;
  name: string;
  path: string;
  description: string;
  // 이 스킬이 맞는 용어의 id
  appliesTo: string[];
  // 스킬이 스스로 적었으면 참, 그룹 이름으로 대신했으면 거짓이다
  hasAppliesTo: boolean;
}

export enum MatchReason {
  ALWAYS = "always",
  DETECTED = "detected",
  INHERITED = "inherited",
}

// 작업 저장소에 맞는 용어와 그 까닭
export interface TermMatch {
  termId: string;
  reason: MatchReason;
  // 상위 용어라서 맞았으면 그 아래 용어의 id
  viaTermId: string | null;
  evidence: string[];
}

export interface RecommendedSkill {
  skill: SkillNode;
  matchedTermIds: string[];
}

export interface Recommendation {
  projectTerms: TermMatch[];
  skills: RecommendedSkill[];
  // 맞는 용어가 하나도 없는 스킬
  unclassified: SkillNode[];
  groups: string[];
}
