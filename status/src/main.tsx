import "./module-css-order";
import "./styles.css";
import { type JSX, StrictMode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { App } from "./app/app";

const rootElement: HTMLElement = document.getElementById("root") as HTMLElement;
const reactRoot: Root = createRoot(rootElement);
const root: JSX.Element = (
  <StrictMode>
    <App />
  </StrictMode>
);

reactRoot.render(root);
