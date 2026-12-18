import { createHashRouter, redirect } from "react-router-dom";

import { BoardLayout } from "@/app/routes/board/board-layout";
import { FlowRoute } from "@/app/routes/board/flow";
import { IssueLayout } from "@/app/routes/board/issue/issue-layout";
import { IssueOverviewRoute } from "@/app/routes/board/issue/overview";
import { IssueActivityRoute } from "@/app/routes/board/issue/activity";
import { IssuePlanRoute } from "@/app/routes/board/issue/plan";
import { IssuePromptRoute } from "@/app/routes/board/issue/prompt";
import { IssueReviewRoute } from "@/app/routes/board/issue/review";
import { IssueTestRoute } from "@/app/routes/board/issue/test";
import { IssueTimelineRoute } from "@/app/routes/board/issue/timeline";
import { IssueWorkRoute } from "@/app/routes/board/issue/work";
import { PersonRoute } from "@/app/routes/board/person";
import { AutomationRoute } from "@/app/routes/control/automation";
import { ControlLayout } from "@/app/routes/control/control-layout";
import { NewIssueRoute } from "@/app/routes/control/new-issue";
import { TokenRoute } from "@/app/routes/control/token";
import { HomeRoute } from "@/app/routes/home";
import { TimelineRoute } from "@/app/routes/timeline";
import { RouteError } from "@/components/errors/route-error";
import { AppLayout } from "@/components/layouts/app-layout";
import { TOKEN_PATH } from "@/config/dashboard";
import { loadToken } from "@/lib/token";

function requireToken(): null {
  if (loadToken() === "") {
    throw redirect(TOKEN_PATH);
  }
  return null;
}

// GitHub Pages 는 하위 주소를 index.html 로 돌려주지 않으므로 # 뒤에 경로를 둔다
export const router: ReturnType<typeof createHashRouter> = createHashRouter([
  {
    path: "/",
    Component: AppLayout,
    ErrorBoundary: RouteError,
    children: [
      {
        loader: requireToken,
        ErrorBoundary: RouteError,
        children: [
          { index: true, Component: HomeRoute },
          {
            path: "board",
            children: [
              { index: true, loader: () => redirect("/board/flow") },
              {
                Component: BoardLayout,
                children: [
                  { path: "flow", Component: FlowRoute },
                  { path: "person", Component: PersonRoute },
                ],
              },
              {
                path: "issue/:issueNumber",
                Component: IssueLayout,
                children: [
                  { path: "overview", Component: IssueOverviewRoute },
                  { path: "plan", Component: IssuePlanRoute },
                  { path: "activity", Component: IssueActivityRoute },
                  { path: "prompt", Component: IssuePromptRoute },
                  { path: "work", Component: IssueWorkRoute },
                  { path: "test", Component: IssueTestRoute },
                  { path: "review", Component: IssueReviewRoute },
                  { path: "timeline", Component: IssueTimelineRoute },
                ],
              },
            ],
          },
          { path: "timeline", Component: TimelineRoute },
        ],
      },
      {
        path: "control",
        Component: ControlLayout,
        children: [
          { index: true, loader: () => redirect("/control/automation") },
          { path: "automation", loader: requireToken, Component: AutomationRoute },
          { path: "new-issue", loader: requireToken, Component: NewIssueRoute },
          { path: "token", Component: TokenRoute },
        ],
      },
    ],
  },
]);
