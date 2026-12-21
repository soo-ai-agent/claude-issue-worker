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

export interface Term {
  readonly id: string;
  readonly label: string;
  readonly description: string;
  // 상위 용어. kotlin-spring 은 spring, kotlin 의 하위라서 그 스킬도 받는다
  readonly isA: readonly string[];
  // 같은 뜻의 다른 이름. applies-to 에 쓰면 검사가 본 이름을 알려 준다
  readonly aliases: readonly string[];
  // 모든 프로젝트에 늘 붙는 용어(common 같은)
  readonly always: boolean;
  // 없으면 사람이 골라야 하는 용어(문서 작성 같은)
  readonly detect: DetectRule | null;
}

export interface Vocabulary {
  readonly terms: readonly Term[];
}

/** 작업 저장소에서 읽은 근거입니다. */
export interface ProjectSignals {
  // git 트리의 파일 경로
  readonly paths: readonly string[];
  // package.json 들의 dependencies, devDependencies 이름
  readonly dependencies: readonly string[];
  // build.gradle, build.gradle.kts, settings.gradle(.kts), pom.xml 글을 이은 것
  readonly buildText: string;
}

export interface SkillNode {
  readonly group: string;
  readonly name: string;
  // SKILL.md 가 든 폴더
  readonly path: string;
  readonly description: string;
  // SKILL.md 의 applies-to. 없으면 그룹 이름이 용어일 때 그 용어 하나, 아니면 빈 목록
  readonly appliesTo: readonly string[];
  // applies-to 를 스킬에 직접 적었는지(false 면 그룹 이름으로 대신함)
  readonly declared: boolean;
}

export enum MatchReason {
  // always: true 인 용어
  ALWAYS = "always",
  // detect 가 프로젝트에서 맞은 용어
  DETECTED = "detected",
  // 맞은 용어의 상위 용어(is-a)
  INHERITED = "inherited",
}

export interface TermMatch {
  readonly termId: string;
  readonly reason: MatchReason;
  // INHERITED 면 어느 맞은 용어를 거쳐 왔는지
  readonly via: string | null;
  // DETECTED 면 맞은 근거(파일 경로, 의존성 이름). 화면에 이유로 보여 준다
  readonly evidence: readonly string[];
}

export interface RecommendedSkill {
  readonly skill: SkillNode;
  // 이 스킬을 추천하게 만든 프로젝트 용어들
  readonly terms: readonly string[];
}

export interface Recommendation {
  readonly projectTerms: readonly TermMatch[];
  readonly skills: readonly RecommendedSkill[];
  // 용어가 없어 판단 못 한 스킬. Claude 가 설명으로 고르거나 사람이 고른다
  readonly unclassified: readonly SkillNode[];
  // 엔진이 실을 그룹(CLAUDE_SKILLS_GROUPS). 추천 스킬이 든 그룹, 이름순
  readonly groups: readonly string[];
}

export interface Ontology {
  // 스킬 저장소에 vocabulary.yml 이 없으면 null
  readonly vocabulary: Vocabulary | null;
  readonly skills: readonly SkillNode[];
  // 용어집과 스킬이 어긋난 곳(없는 용어, 다른 이름 사용, 순환 is-a). 스킬 저장소의 검사와 같은 규칙
  readonly problems: readonly string[];
  readonly recommendation: Recommendation;
}
