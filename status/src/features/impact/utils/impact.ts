import type { Impact } from "@/features/impact/types/impact";
import { ImpactCoverage } from "@/features/impact/types/impact-coverage";
import type { ImpactFile } from "@/features/impact/types/impact-file";
import type { ImpactGroup } from "@/features/impact/types/impact-group";
import type { ImpactHop } from "@/features/impact/types/impact-hop";
import type { ImpactUnresolved } from "@/features/impact/types/impact-unresolved";

type Json = Record<string, unknown>;

function isObject(value: unknown): value is Json {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// 엔진(shared/impact.js)의 제한: files 는 테스트 아닌 것 200 + 테스트 200, unresolved 는 20. 단계와 이유는 넉넉히 잡는다
const MAX_FILES: number = 400;
const MAX_UNRESOLVED: number = 20;
const MAX_HOPS: number = 100;
const MAX_REASONS: number = 20;
const SHA: RegExp = /^[0-9a-f]{40}$/;

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

// 칸마다 형식이 맞는 것만 남긴다. 하나라도 틀리거나 한도를 넘으면 null
function listOf<T>(value: unknown, max: number, isItem: (item: Json) => boolean): readonly T[] | null {
  if (!Array.isArray(value) || value.length > max || !value.every((item: unknown): boolean => isObject(item) && isItem(item))) {
    return null;
  }
  return value as T[];
}

/**
 * impact.json 을 읽은 값이 약속한 형식인지 확인합니다. 모르는 version 이나 깨진 값은 null 이에요.
 * 기록 브랜치의 파일이라 형식을 믿지 않고, 그릴 때 쓰는 칸과 칸 사이의 관계(파일의 단계가 단계 표에 있는지 등)를 모두 확인해요.
 */
export function impactOf(value: unknown): Impact | null {
  if (!isObject(value) || value.version !== 1 || typeof value.sha !== "string" || !SHA.test(value.sha)) {
    return null;
  }
  if (!Object.values(ImpactCoverage).includes(value.coverage as ImpactCoverage)) {
    return null;
  }
  if (![value.changed, value.tracked, value.total, value.tests, value.unresolvedCount].every(isCount)) {
    return null;
  }
  const hops: readonly ImpactHop[] | null = listOf<ImpactHop>(
    value.hops, MAX_HOPS, (item: Json): boolean => [item.hop, item.files, item.tests, item.total].every(isCount),
  );
  const files: readonly ImpactFile[] | null = listOf<ImpactFile>(
    value.files, MAX_FILES, (item: Json): boolean => typeof item.path === "string" && isCount(item.hop) && typeof item.test === "boolean",
  );
  const unresolved: readonly ImpactUnresolved[] | null = listOf<ImpactUnresolved>(
    value.unresolved, MAX_UNRESOLVED, (item: Json): boolean => typeof item.from === "string" && typeof item.spec === "string",
  );
  if (hops === null || files === null || unresolved === null) {
    return null;
  }
  const reasons: unknown = value.reasons;
  if (!Array.isArray(reasons) || reasons.length > MAX_REASONS || !reasons.every((reason: unknown) => typeof reason === "string")) {
    return null;
  }
  // 단계가 겹치거나, 단계 표에 없는 단계의 파일이 있거나, 전체 수보다 파일이 많으면 그릴 때 파일이 말없이 빠지거나 두 번 나온다
  const hopNumbers: Set<number> = new Set(hops.map((hop: ImpactHop): number => hop.hop));
  if (hopNumbers.size !== hops.length || files.length > (value.total as number) || !files.every((file: ImpactFile): boolean => hopNumbers.has(file.hop))) {
    return null;
  }
  // 엔진은 이유가 하나라도 있으면 partial 로 낸다. 아니면 이유를 숨긴 채 「빠진 것 없음」으로 그리게 된다
  if (value.coverage !== ImpactCoverage.PARTIAL && (reasons.length > 0 || unresolved.length > 0)) {
    return null;
  }
  return {
    sha: value.sha,
    changed: value.changed as number,
    tracked: value.tracked as number,
    total: value.total as number,
    tests: value.tests as number,
    hops: hops,
    files: files,
    coverage: value.coverage as ImpactCoverage,
    reasons: reasons as string[],
    unresolved: unresolved,
    unresolvedCount: value.unresolvedCount as number,
  };
}

/** impact.json 의 글을 읽습니다. JSON 이 아니면 null 이에요. */
export function impactOfText(text: string): Impact | null {
  try {
    return impactOf(JSON.parse(text));
  } catch {
    return null;
  }
}

/** 파일을 단계별로 묶습니다. 단계 순서는 hops 를 따르고, 목록이 잘려 파일이 없는 단계도 남겨요. */
export function groupByHop(impact: Impact): ImpactGroup[] {
  return impact.hops.map((hop: ImpactHop) => ({
    hop: hop,
    files: impact.files.filter((file: ImpactFile): boolean => file.hop === hop.hop),
  }));
}
