// 스킬 용어집(공유 스킬 저장소의 vocabulary.yml)과 그것으로 그린 분류 그래프, 추천의 모양입니다.
// 용어집 형식은 스킬 저장소 README 의 「용어집」 절과 같아야 합니다.

/** 프로젝트에서 용어를 알아보는 근거. 빈 목록은 조건 없음이고, 채운 목록끼리는 모두 맞아야 합니다(목록 안은 하나만 맞으면 됨). */
export interface DetectRule {
  // 이 이름의 파일이 어느 폴더에든 있으면 맞음. 예: tsconfig.json
  readonly files: readonly string[];
  // package.json 의존성 이름이 같거나, 빌드 파일(build.gradle(.kts), pom.xml) 글에 들어 있으면 맞음
  readonly deps: readonly string[];
  // 이 확장자로 끝나는 파일이 있으면 맞음. 예: .kt
  readonly ext: readonly string[];
}
