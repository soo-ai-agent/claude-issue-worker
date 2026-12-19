import { REPOSITORY } from "@/config/dashboard";

// 대시보드가 쓰는 권한. secrets 는 설치 점검에서 Secret 이 있는지만 본다
const GITHUB_PERMISSIONS: Readonly<Record<string, string>> = {
  actions: "write",
  contents: "write",
  issues: "write",
  pull_requests: "write",
  secrets: "read",
};

/**
 * 권한을 미리 채운 GitHub fine-grained 토큰 만들기 주소입니다.
 * 저장소는 주소로 고를 수 없어 사람이 화면에서 고릅니다.
 */
export function githubTokenUrl(repository: string = REPOSITORY): string {
  const query: URLSearchParams = new URLSearchParams({
    name: "Claude dashboard",
    description: `${repository} 대시보드에서 쓰는 토큰`,
    target_name: repository.split("/")[0],
    expires_in: "90",
    ...GITHUB_PERMISSIONS,
  });
  return `https://github.com/settings/personal-access-tokens/new?${query.toString()}`;
}

export const ANTHROPIC_KEY_URL: string = "https://platform.claude.com/settings/keys";

/** 붙여 넣은 글이 GitHub 토큰처럼 생겼는지 봅니다. 틀려도 저장은 GitHub 이 최종 판단합니다. */
export function looksLikeGithubToken(text: string): boolean {
  return /^(github_pat_|ghp_)\S+$/.test(text.trim());
}

export function looksLikeAnthropicKey(text: string): boolean {
  return /^sk-ant-\S+$/.test(text.trim());
}
