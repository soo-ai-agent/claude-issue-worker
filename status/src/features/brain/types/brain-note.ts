import type { PropertyValue } from "@/features/brain/types/property-value";

export interface BrainNote {
  readonly path: string;
  readonly name: string;
  // brain/ 바로 아래 폴더. 맨 위 노트는 빈 문자열
  readonly folder: string;
  readonly properties: Readonly<Record<string, PropertyValue>>;
  readonly tags: readonly string[];
  // [[ ]] 안의 노트 이름. 별칭과 제목(#) 은 뗀 것
  readonly links: readonly string[];
  readonly words: number;
}
