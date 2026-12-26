import type { RowSummary } from "@/features/logs/types/row-summary";
import { didOfLog } from "@/features/logs/utils/did";
import { type ParsedLog, parseLog } from "@/features/logs/utils/logs";
import { summarizeLog } from "@/features/logs/utils/summary";

/** 로그 원문 하나를 읽은 결과입니다. text 가 undefined 면 아직 못 받았어요. */
export interface LogTextRead {
  // 로그 경로
  readonly path: string;
  // 파일 이름에서 읽은 역할. 머리말에 역할이 없을 때 써요
  readonly role: string;
  readonly text: string | undefined;
  readonly isError: boolean;
}

/** 값이 undefined 면 읽는 중, null 이면 못 읽었고, 키가 없으면 요약 대상이 아니에요. 키는 로그 경로예요. */
export type RowSummaries = ReadonlyMap<string, RowSummary | null | undefined>;

/** 읽은 로그 원문마다 목록 한 줄의 요약을 만들어요. */
export function rowSummariesOf(reads: readonly LogTextRead[]): RowSummaries {
  return new Map(reads.map((read: LogTextRead): [string, RowSummary | null | undefined] => {
    if (read.text === undefined) {
      return [read.path, read.isError ? null : undefined];
    }
    const { header, lines }: ParsedLog = parseLog(read.text);
    const role: string = header?.role ?? read.role;
    return [read.path, { ...summarizeLog(role, lines), did: didOfLog(header, role, lines) }];
  }));
}
