/** 작업 저장소에서 읽은 근거입니다. */
export interface ProjectSignals {
  // git 트리의 파일 경로
  readonly paths: readonly string[];
  // package.json 들의 dependencies, devDependencies 이름
  readonly dependencies: readonly string[];
  // build.gradle, build.gradle.kts, settings.gradle(.kts), pom.xml 글을 이은 것
  readonly buildText: string;
}
