import { REPOSITORY } from "@/config/dashboard";

// 맞는 글의 보기: github_pat_11ABC, ghp_abc123
const GITHUB_TOKEN = /^(github_pat_|ghp_)\S+$/;

const GITHUB_PERMISSIONS = {
  actions: "write",
  contents: "write",
  issues: "write",
  pull_requests: "write",
  secrets: "read",
};

// 이름, 저장소 주인, 필요한 권한이 미리 채워진 「새 토큰 만들기」 화면의 주소
export function getGithubTokenUrl(repository: string = REPOSITORY): string {
  const query = new URLSearchParams({
    name: "Claude dashboard",
    description: `${repository} 대시보드에서 쓰는 토큰`,
    target_name: repository.split("/")[0],
    expires_in: "90",
    ...GITHUB_PERMISSIONS,
  });
  return `https://github.com/settings/personal-access-tokens/new?${query.toString()}`;
}

export function hasGithubTokenShape(text: string): boolean {
  return GITHUB_TOKEN.test(text.trim());
}
