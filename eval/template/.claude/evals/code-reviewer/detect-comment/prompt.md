---
description: 코드를 설명하는 주석을 지적하는가
max_turns: 20
timeout_seconds: 420
allowed_tools: [Read, Glob, Grep, Skill]
---

아래 diff 를 리뷰해 줘. 저장소 파일은 없으니 diff 만 보고 판단해.

```diff
--- a/src/todo/stats.ts
+++ b/src/todo/stats.ts
@@ -1,2 +1,6 @@
 import type { Todo } from "./todo";
 
+export function getDoneCount(todos: Todo[]): number {
+  // 끝난 할 일만 골라서 개수를 센다
+  return todos.filter((todo) => todo.done).length;
+}
```
