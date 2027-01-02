---
description: 어려운 동사로 시작하는 함수 이름을 지적하는가
max_turns: 20
timeout_seconds: 420
allowed_tools: [Read, Glob, Grep, Skill]
---

아래 diff 를 리뷰해 줘. 저장소 파일은 없으니 diff 만 보고 판단해.

```diff
--- a/src/order/total.ts
+++ b/src/order/total.ts
@@ -1,2 +1,5 @@
 import type { Order } from "./order";
 
+export function executeAggregation(orders: Order[]): number {
+  return orders.reduce((sum, order) => sum + order.price, 0);
+}
```
