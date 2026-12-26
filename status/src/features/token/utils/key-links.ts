import { REPOSITORY } from "@/config/dashboard";

const GITHUB_PERMISSIONS: Readonly<Record<string, string>> = {
  actions: "write",
  contents: "write",
  issues: "write",
  pull_requests: "write",
  secrets: "read",
};

export function getGithubTokenUrl(repository: string = REPOSITORY): string {
  const query: URLSearchParams = new URLSearchParams({
    name: "Claude dashboard",
    description: `${repository} 대시보드에서 쓰는 토큰`,
    target_name: repository.split("/")[0],
    expires_in: "90",
    ...GITHUB_PERMISSIONS,
  });
  return `https://github.com/settings/personal-access-tokens/new?${query.toString()}`;
}

export function hasGithubTokenShape(text: string): boolean {
  return /^(github_pat_|ghp_)\S+$/.test(text.trim());
}
