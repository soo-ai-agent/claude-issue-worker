import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

const CSS_MODULE_PATTERN: RegExp = /\.module\.css(\?.*)?$/;

/**
 * 빌드 도구는 클래스 이름을 쓰지 않는 CSS 모듈 import 를 지운다. 그러면 src/module-css-order.ts 의 목록이 통째로 사라져
 * CSS 가 화면마다의 파일로 흩어지고, 전역 CSS 보다 늦게 실려 우선순위가 뒤집힌다(개발 서버에서는 지워지지 않아 드러나지 않는다).
 * CSS 모듈을 지우지 못하게 표시해 목록의 순서 그대로 한 파일에 실리게 한다.
 */
function keepCssModuleOrder(): Plugin {
  return {
    name: "keep-css-module-order",
    enforce: "post",
    transform(_code: string, id: string): { moduleSideEffects: "no-treeshake" } | null {
      return CSS_MODULE_PATTERN.test(id) ? { moduleSideEffects: "no-treeshake" } : null;
    },
  };
}

export default defineConfig({
  // GitHub Pages 는 https://<소유자>.github.io/<저장소>/ 아래에서 열리므로 파일을 상대 경로로 부른다
  base: "./",
  plugins: [react(), keepCssModuleOrder()],
  resolve: {
    alias: {
      "@": new URL("./src", import.meta.url).pathname,
    },
  },
});
