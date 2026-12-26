import type { Loaded } from "@/features/skills/types/loaded";
import type { SkillsSource } from "@/features/skills/types/skills-source";

/** 스킬 화면들이 함께 읽는 값입니다. 설정 파일의 값과, 거기 적힌 공유 스킬 저장소에서 읽은 것이에요. */
export interface SkillsConnection {
  // 설정 파일의 값. 읽기 전에는 source 가 「연결 안 함」과 같은 모양이다
  readonly settings: Loaded<Readonly<Record<string, string>>>;
  readonly source: SkillsSource;
}
