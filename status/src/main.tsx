import "./module-css-order";
import "./styles.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app/app";

const rootElement = document.getElementById("root") as HTMLElement;
const reactRoot = createRoot(rootElement);
const root = (
  <StrictMode>
    <App />
  </StrictMode>
);

reactRoot.render(root);
