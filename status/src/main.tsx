import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { App } from "@/app/app";
import "@/styles.css";

const root: HTMLElement | null = document.getElementById("root");
if (root === null) {
  throw new Error("index.html 에 #root 가 없습니다");
}
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
