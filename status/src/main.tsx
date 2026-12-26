// import 만으로 동작하는 전역 설정을 앱보다 먼저 불러온다. 모듈 CSS 목록 -> 전역 CSS 순서라 우선순위가 같으면 전역이 이긴다
import "./module-css-order";
import "./styles.css";
import { type JSX, StrictMode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { App } from "./app/app";

// React 를 붙일 자리를 찾는다. #root 는 index.html 에 늘 있어 null 을 뺀다
const rootElement: HTMLElement = document.getElementById("root") as HTMLElement;
const reactRoot: Root = createRoot(rootElement);
const root: JSX.Element = (
  <StrictMode>
    <App />
  </StrictMode>
);

reactRoot.render(root);
