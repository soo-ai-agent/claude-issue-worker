export enum MatchReason {
  // always: true 인 용어
  ALWAYS = "always",
  // detect 가 프로젝트에서 맞은 용어
  DETECTED = "detected",
  // 맞은 용어의 상위 용어(is-a)
  INHERITED = "inherited",
}
