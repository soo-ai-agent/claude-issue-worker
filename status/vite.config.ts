import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  // GitHub Pages 는 https://<소유자>.github.io/<저장소>/ 아래에서 열리므로 파일을 상대 경로로 부른다
  base: "./",
  plugins: [react()],
  resolve: {
    alias: {
      "@styles": new URL("./styles", import.meta.url).pathname,
      "@": new URL("./src", import.meta.url).pathname,
    },
  },
});
