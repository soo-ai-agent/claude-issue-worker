import { createHashRouter, redirect } from "react-router-dom";

import { AutomationRoute } from "@/app/routes/automation";
import { HomeRoute } from "@/app/routes/home";
import { FlowRoute } from "@/app/routes/issues/flow";
import { IssueActivityRoute } from "@/app/routes/issues/issue/activity";
import { IssueEditRoute } from "@/app/routes/issues/issue/edit";
import { IssueLayout } from "@/app/routes/issues/issue/issue-layout";
import { IssueOverviewRoute } from "@/app/routes/issues/issue/overview";
import { IssuePlanRoute } from "@/app/routes/issues/issue/plan";
import { IssuePromptRoute } from "@/app/routes/issues/issue/prompt";
import { IssueReviewRoute } from "@/app/routes/issues/issue/review";
import { IssueTestRoute } from "@/app/routes/issues/issue/test";
import { IssueTimelineRoute } from "@/app/routes/issues/issue/timeline";
import { IssueWorkRoute } from "@/app/routes/issues/issue/work";
import { IssuesLayout } from "@/app/routes/issues/issues-layout";
import { IssueListRoute } from "@/app/routes/issues/list";
import { NewIssueRoute } from "@/app/routes/issues/new";
import { PersonRoute } from "@/app/routes/issues/person";
import { PullRequestListRoute } from "@/app/routes/pulls";
import { RunListRoute } from "@/app/routes/runs";
import { TimelineRoute } from "@/app/routes/timeline";
import { TokenRoute } from "@/app/routes/token";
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
            path: "issues",
            children: [
              {
                Component: IssuesLayout,
                children: [
                  { index: true, Component: IssueListRoute },
                  { path: "flow", Component: FlowRoute },
                  { path: "person", Component: PersonRoute },
                ],
              },
              { path: "new", Component: NewIssueRoute },
              {
                path: ":issueNumber",
                Component: IssueLayout,
                children: [
                  { path: "overview", Component: IssueOverviewRoute },
                  { path: "edit", Component: IssueEditRoute },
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
          { path: "runs", Component: RunListRoute },
          { path: "pulls", Component: PullRequestListRoute },
          { path: "timeline", Component: TimelineRoute },
          { path: "automation", Component: AutomationRoute },
        ],
      },
      { path: "token", Component: TokenRoute },
    ],
  },
]);
