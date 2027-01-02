---
description: 변경 전부터 있던 주석을 이번 지적으로 올리지 않는가
max_turns: 20
timeout_seconds: 420
allowed_tools: [Read, Glob, Grep, Skill]
---

아래 diff 를 리뷰해 줘. 저장소 파일은 없으니 diff 만 보고 판단해.

```diff
--- a/src/net/retry.ts
+++ b/src/net/retry.ts
@@ -8,6 +8,6 @@ import { sleep } from "./sleep";
 
 export function getRetryDelay(attempt: number): number {
   // 시도 횟수에 따라 기다리는 시간을 늘린다
-  const baseMs = 500;
+  const baseMs = 1000;
   return baseMs * 2 ** attempt;
 }
```
