export interface SkillChangeFile {
  path: string;
  text: string;
  // 고치기 시작할 때의 sha. 새 파일은 null
  sha: string | null;
}
