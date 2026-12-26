/** 스킬 저장소로 고를 수 있는 GitHub 저장소 한 줄입니다. */
export interface RepoCandidate {
  readonly fullName: string;
  // 설명이 없으면 빈 글자
  readonly description: string;
  readonly isPrivate: boolean;
  // 마지막으로 고친 때(ISO 시각). 모르면 빈 글자
  readonly updatedAt: string;
}
