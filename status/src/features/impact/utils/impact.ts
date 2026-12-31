import type { Impact } from "@/features/impact/types/impact";
import { ImpactCoverage } from "@/features/impact/types/impact-coverage";
import type { ImpactFile } from "@/features/impact/types/impact-file";
import type { ImpactGroup } from "@/features/impact/types/impact-group";
import type { ImpactHop } from "@/features/impact/types/impact-hop";
import type { ImpactUnresolved } from "@/features/impact/types/impact-unresolved";
import { isCount, isObject, isSha } from "@/features/impact/utils/json-check";

// 엔진(shared/impact/find.js)이 싣는 수보다 작게 잡으면 표를 통째로 버리게 된다
const MAX_FILES: number = 400;
const MAX_UNRESOLVED: number = 20;
const MAX_HOPS: number = 100;
const MAX_REASONS: number = 20;

export function parseImpact(text: string): Impact | null {
  try {
    return readImpact(JSON.parse(text));
  } catch {
    return null;
  }
}

function readImpact(value: unknown): Impact | null {
  if (!isObject(value) || value.version !== 1) {
    return null;
  }
  const { sha, coverage, reasons, hops, files, unresolved }: Record<string, unknown> = value;
  const { changed, tracked, total, tests, unresolvedCount }: Record<string, unknown> = value;
  if (!isSha(sha) || !isCoverage(coverage)) {
    return null;
  }
  if (!isCount(changed) || !isCount(tracked) || !isCount(total) || !isCount(tests)) {
    return null;
  }
  if (!isCount(unresolvedCount)) {
    return null;
  }
  if (!isList(reasons, MAX_REASONS) || !reasons.every(isText)) {
    return null;
  }
  if (!isList(hops, MAX_HOPS) || !hops.every(isHop)) {
    return null;
  }
  if (!isList(files, MAX_FILES) || !files.every(isFile)) {
    return null;
  }
  if (!isList(unresolved, MAX_UNRESOLVED) || !unresolved.every(isUnresolved)) {
    return null;
  }

  const hopNumbers: Set<number> = new Set(hops.map((hop: ImpactHop): number => hop.hop));
  const hasRepeatedHop: boolean = hopNumbers.size !== hops.length;
  const hasUnknownHop: boolean = files.some((file: ImpactFile): boolean => !hopNumbers.has(file.hop));
  if (hasRepeatedHop || hasUnknownHop || files.length > total) {
    return null;
  }
  // 빠진 까닭이 있는데 partial 이 아니면 「빠진 것 없음」으로 잘못 보이므로 버린다
  const hasMissing: boolean = reasons.length > 0 || unresolved.length > 0;
  if (hasMissing && coverage !== ImpactCoverage.PARTIAL) {
    return null;
  }

  return {
    sha,
    changed,
    tracked,
    total,
    tests,
    hops,
    files,
    coverage,
    reasons,
    unresolved,
    unresolvedCount,
  };
}

function isText(value: unknown): value is string {
  return typeof value === "string";
}

function isList(value: unknown, maxLength: number): value is unknown[] {
  return Array.isArray(value) && value.length <= maxLength;
}

function isCoverage(value: unknown): value is ImpactCoverage {
  return Object.values(ImpactCoverage).some((coverage: ImpactCoverage): boolean => coverage === value);
}

function isHop(value: unknown): value is ImpactHop {
  return isObject(value) && isCount(value.hop) && isCount(value.files) && isCount(value.tests) && isCount(value.total);
}

function isFile(value: unknown): value is ImpactFile {
  return isObject(value) && isText(value.path) && isCount(value.hop) && typeof value.test === "boolean";
}

function isUnresolved(value: unknown): value is ImpactUnresolved {
  return isObject(value) && isText(value.from) && isText(value.spec);
}

export function groupByHop(impact: Impact): ImpactGroup[] {
  return impact.hops.map((hop: ImpactHop) => ({
    hop,
    files: impact.files.filter((file: ImpactFile): boolean => file.hop === hop.hop),
  }));
}
