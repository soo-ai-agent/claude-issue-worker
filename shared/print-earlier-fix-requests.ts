import fs from "node:fs";
import type { Comment } from "./add-comments-page.ts";

const titles: string[] = process.argv.slice(2);
const comments: Comment[] = JSON.parse(fs.readFileSync("/tmp/pr-comments.json", "utf8"));

function isFixRequest(comment: Comment): boolean {
  return titles.some((title: string): boolean => comment.body.startsWith("## " + title));
}

const fixRequests: Comment[] = comments.filter(isFixRequest);
// 마지막 지적은 지시문의 「작업」에 이미 들어 있다
const earlierRequests: Comment[] = fixRequests.slice(0, -1);

if (earlierRequests.length > 0) {
  console.log("## 앞선 회차의 지적\n");
  console.log("아래는 이미 한 번씩 고치려 했던 지적이다. 같은 지적이 이번에도 있으면 지난번과 다른 방법으로 고쳐라.\n");
}
earlierRequests.forEach((request: Comment, index: number): void => {
  // 지적 글의 제목이 지시문의 제목과 섞이지 않게 한다
  const textWithSmallerTitles: string = request.body.replace(/^## /gm, "#### ");
  console.log(`### ${index + 1}회차\n`);
  console.log(`${textWithSmallerTitles}\n`);
});
