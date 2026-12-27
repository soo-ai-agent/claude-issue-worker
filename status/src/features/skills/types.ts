import type { Repository } from "@/types/github";

export type ConnectCheck =
  | { kind: "none" }
  | { kind: "checking" }
  | { kind: "unreadable" }
  | { kind: "empty" }
  | { kind: "searching" }
  | { kind: "noSkills" }
  | { kind: "found"; skillCount: number; groupCount: number };

export interface ConnectedSkills {
  values: Record<string, string>;
  repo: string;
  readRef: string;
  defaultBranch: string;
  canWrite: boolean;
  skills: SharedSkill[];
}

export interface DetectRule {
  files: string[];
  deps: string[];
  ext: string[];
}

export type Loaded<T> =
  { status: "pending" } | { status: "error"; error: Error } | { status: "success"; data: T };

export enum MatchReason {
  ALWAYS = "always",
  DETECTED = "detected",
  INHERITED = "inherited",
}

export interface OntologyInputs {
  vocabularyText: string | null;
  signals: ProjectSignals;
}

export interface Ontology {
  vocabulary: Vocabulary | null;
  skills: SkillNode[];
  problems: string[];
  recommendation: Recommendation;
}

export interface ProjectSignals {
  paths: string[];
  dependencies: string[];
  buildText: string;
}

export interface RankedCandidate extends RepoCandidate {
  isLikelySkillRepo: boolean;
  isConnected: boolean;
}

export interface Recommendation {
  projectTerms: TermMatch[];
  skills: RecommendedSkill[];
  unclassified: SkillNode[];
  groups: string[];
}

export interface RecommendedSkill {
  skill: SkillNode;
  matchedTermIds: string[];
}

export interface RepoCandidate {
  fullName: string;
  description: string;
  isPrivate: boolean;
  updatedAt: string;
}

export interface RoleSelection {
  setting: string;
  role: string;
  selected: SelectedSkill[];
}

export interface SelectedSkill {
  name: string;
  row: SkillRow | null;
}

export interface SharedSkillEntry {
  group: string;
  name: string;
  path: string;
}

export interface SharedSkill extends SharedSkillEntry {
  description: string;
  text: string;
}

export enum SkillAction {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
}

export interface SkillChange {
  repo: string;
  action: SkillAction;
  group: string;
  name: string;
  files: { path: string; text: string }[];
}

export interface SkillFileChange {
  filename: string;
  status: string;
}

export interface SkillNode {
  group: string;
  name: string;
  path: string;
  description: string;
  appliesTo: string[];
  hasAppliesTo: boolean;
}

export type SkillPullState =
  | { status: "idle" }
  | { status: "pending" }
  | { status: "error"; error: Error }
  | { status: "success"; url: string };

export interface SkillRow {
  name: string;
  description: string;
  source: SkillSource;
  overridesShared: boolean;
}

export enum SkillSource {
  LOCAL = "local",
  SHARED = "shared",
}

export interface SkillsConnection {
  settings: Loaded<Record<string, string>>;
  source: SkillsSource;
}

export interface SkillsRepository {
  repository: Repository;
  headSha: string;
}

export interface SkillsSource {
  repo: string;
  pinnedRef: string;
  groups: string[];
  readRef: string;
  repository: Loaded<SkillsRepository | null>;
  shared: Loaded<SharedSkill[]>;
}

export type SkillsUnavailableView =
  | { status: "pending" }
  | { status: "error"; error: Error }
  | { status: "disconnected"; message: string };

// ponytail: 브랜치와 태그를 100개씩만 읽으므로 그 뒤의 것은 이름을 직접 적어야 한다
export interface SkillsVersions {
  branches: string[];
  tags: string[];
}

export interface TermMatch {
  termId: string;
  reason: MatchReason;
  viaTermId: string | null;
  evidence: string[];
}

export interface Term {
  id: string;
  label: string;
  description: string;
  parentIds: string[];
  aliases: string[];
  isAlways: boolean;
  detect: DetectRule | null;
}

export interface VersionChoice {
  kind: VersionKind;
  value: string;
  name: string;
}

export enum VersionKind {
  DEFAULT = "default",
  BRANCH = "branch",
  TAG = "tag",
  COMMIT = "commit",
  CUSTOM = "custom",
}

export interface Vocabulary {
  terms: Term[];
}
