import fs from "node:fs";

export interface PullRequest {
  title: string;
  // GitHub 은 본문 없이 연 PR 의 body 를 null 로 준다
  body: string | null;
  base: { ref: string };
  // GitHub 은 PR 을 올린 포크가 지워지면 repo 를 null 로 준다
  head: { ref: string; repo: { full_name: string } | null };
}

function getField(pr: PullRequest, name: string): string {
  switch (name) {
    case "head_repository":
      return pr.head.repo === null ? "" : pr.head.repo.full_name;
    case "target_branch":
      return pr.base.ref;
    case "source_branch":
      return pr.head.ref;
    case "title_and_body":
      return pr.title + "\n\n" + (pr.body ?? "");
    default:
      throw new Error(`모르는 항목이에요: ${name}`);
  }
}

const fieldName: string = process.argv[2];
const pr: PullRequest = JSON.parse(fs.readFileSync("/tmp/pr.json", "utf8"));
console.log(getField(pr, fieldName));
