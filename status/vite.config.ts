import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

const CSS_MODULE_PATTERN: RegExp = /\.module\.css(\?.*)?$/;

// 클래스를 쓰지 않는 CSS 모듈 import 를 빌드가 지우면 CSS 순서가 뒤집히는데, 개발 서버에서는 안 보인다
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
  base: "./",
  plugins: [react(), keepCssModuleOrder()],
  resolve: {
    alias: {
      "@": new URL("./src", import.meta.url).pathname,
    },
  },
});
