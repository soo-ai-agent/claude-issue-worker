import type { JSX } from "react";
import { RouterProvider } from "react-router-dom";

import { AppProvider } from "@/app/provider";
import { router } from "@/app/router";

export function App(): JSX.Element {
  return (
    <AppProvider>
      <RouterProvider router={router} />
    </AppProvider>
  );
}
