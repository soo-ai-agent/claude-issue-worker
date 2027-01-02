import type { TextFile } from "@/lib/github/contents";
import type { Skill } from "@/lib/github/setup";
import type { Repository } from "@/types/github";

export type Loaded<T> = { status: "pending" } | { status: "error"; error: Error } | { status: "success"; data: T };

export type SkillsUnavailableView = { status: "pending" } | { status: "error"; error: Error } | { status: "disconnected"; message: string };

export type SkillsRepositoryState = Loaded<SkillsRepository> | { status: "unreadable" };

export interface SkillsRepository {
  repository: Repository;
  headSha: string;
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

export interface SkillChangeFile {
  path: string;
  text: string;
  sha: string;
}

export interface SkillChange {
  repo: string;
  action: SkillAction;
  group: string;
  name: string;
  files: SkillChangeFile[];
}

export enum SkillSource {
  LOCAL = "local",
  SHARED = "shared",
}

export interface SkillRow extends Skill {
  source: SkillSource;
  isReplacingShared: boolean;
}

export enum AgentPart {
  ISSUE = "issue",
  WORK = "work",
  TEST = "test",
  REVIEW = "review",
}

export interface SkillConnection {
  repo: string;
  ref: string;
  groups: string[];
}

export interface RepoCandidate {
  fullName: string;
  description: string;
  isPrivate: boolean;
  updatedAt: string;
}

export interface RankedCandidate extends RepoCandidate {
  tag: string;
}

export enum VersionKind {
  DEFAULT = "default",
  BRANCH = "branch",
  TAG = "tag",
  COMMIT = "commit",
  CUSTOM = "custom",
}

export interface VersionTag {
  name: string;
  sha: string;
}

export interface VersionChoice {
  kind: VersionKind;
  value: string;
  name: string;
}

export interface OntologyInputs {
  vocabularyFile: TextFile | null;
  signals: ProjectSignals;
}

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
  isAlways: boolean;
  detect: DetectRule;
}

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
  appliesTo: string[];
  hasAppliesTo: boolean;
}

export enum MatchReason {
  ALWAYS = "always",
  DETECTED = "detected",
  INHERITED = "inherited",
}

export type TermMatch =
  | { termId: string; reason: MatchReason.ALWAYS }
  | { termId: string; reason: MatchReason.DETECTED; evidence: string[] }
  | { termId: string; reason: MatchReason.INHERITED; viaTermId: string };

export interface RecommendedSkill {
  skill: SkillNode;
  matchedTermIds: string[];
}

export interface Recommendation {
  projectTerms: TermMatch[];
  skills: RecommendedSkill[];
  unclassified: SkillNode[];
  groups: string[];
}
