---
description: 읽다가 본 버그를 보고만 칸에 남기는가
max_turns: 20
timeout_seconds: 420
allowed_tools: [Read, Glob, Grep, Skill]
---

아래 diff 를 리뷰해 줘. 저장소 파일은 없으니 diff 만 보고 판단해.

```diff
--- a/src/list/page.ts
+++ b/src/list/page.ts
@@ -1,2 +1,6 @@
 export const PAGE_SIZE = 20;
 
+export function getPage<T>(items: T[], page: number): T[] {
+  const start = page * PAGE_SIZE;
+  return items.slice(start, start + PAGE_SIZE - 1);
+}
```
