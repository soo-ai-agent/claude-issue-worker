import { createHashRouter, type LoaderFunctionArgs, redirect } from "react-router-dom";

import { RouteError } from "@/components/errors/error-boundaries";
import { AppLayout } from "@/components/layouts/app-layout";
import { RouteLoading } from "@/components/layouts/route-loading";
import { findIssueNumber } from "@/config/dashboard";
import {
  AUTOMATION_PATH,
  ISSUES_FLOW_PATH,
  ISSUES_PATH,
  ISSUES_PERSON_PATH,
  LOGS_PATH,
  NEW_ISSUE_PATH,
  SETTINGS_SYSTEM_PATH,
  SKILLS_LIST_PATH,
  TIMELINE_PATH,
  TOKEN_PATH,
  getIssueCodePath,
  getIssuePath,
  getWorkspacePath,
} from "@/config/paths";
import { findFlowStage } from "@/features/dashboard/utils/flow-stage";
import { requireAuth } from "@/lib/auth";

function showNotFound(): never {
  throw new Response(null, { status: 404 });
}

function requireIssueNumber({ params }: LoaderFunctionArgs): null {
  if (findIssueNumber(`claude/issue-${params.issueNumber}`) === null) {
    showNotFound();
  }
  return null;
}

function requireFlowStage({ params }: LoaderFunctionArgs): null {
  if (findFlowStage(params.stage) === null) {
    showNotFound();
  }
  return null;
}

function moveTo(path: string): () => Response {
  return () => redirect(path);
}

function moveWithQuery(path: string): (args: LoaderFunctionArgs) => Response {
  return ({ request }) => redirect(`${path}${new URL(request.url).search}`);
}

// GitHub Pages 는 하위 주소를 index.html 로 돌려주지 않아 화면 주소를 # 뒤에 둔다
export const router = createHashRouter([
  {
    path: "/",
    Component: AppLayout,
    ErrorBoundary: RouteError,
    HydrateFallback: RouteLoading,
    children: [
      {
        lazy: async () => ({
          Component: (await import("@/pages/now-layout/now-layout")).NowLayout,
        }),
        children: [
          {
            loader: requireAuth,
            ErrorBoundary: RouteError,
            children: [
              {
                index: true,
                lazy: async () => ({ Component: (await import("@/pages/home/home")).HomeRoute }),
              },
              {
                path: "files",
                lazy: async () => ({ Component: (await import("@/pages/files/files")).FilesRoute }),
              },
              {
                path: "issues",
                children: [
                  {
                    lazy: async () => ({
                      Component: (await import("@/pages/issues/issues-layout")).IssuesLayout,
                    }),
                    children: [
                      {
                        index: true,
                        lazy: async () => ({
                          Component: (await import("@/pages/issues/list")).IssueListRoute,
                        }),
                      },
                      {
                        path: "flow",
                        lazy: async () => ({
                          Component: (await import("@/pages/issues/flow")).FlowRoute,
                        }),
                      },
                      {
                        path: "flow/:stage",
                        loader: requireFlowStage,
                        lazy: async () => ({
                          Component: (await import("@/pages/issues/flow-stage")).FlowStageRoute,
                        }),
                      },
                      {
                        path: "person",
                        lazy: async () => ({
                          Component: (await import("@/pages/issues/person")).PersonRoute,
                        }),
                      },
                      {
                        path: "drafts",
                        lazy: async () => ({
                          Component: (await import("@/pages/issues/drafts")).DraftsRoute,
                        }),
                      },
                    ],
                  },
                  {
                    path: "new",
                    lazy: async () => ({
                      Component: (await import("@/pages/issues/new")).NewIssueRoute,
                    }),
                  },
                  {
                    path: ":issueNumber",
                    loader: requireIssueNumber,
                    lazy: async () => ({
                      Component: (await import("@/pages/issues/issue/issue-layout")).IssueLayout,
                    }),
                    children: [
                      {
                        index: true,
                        loader: ({ params }) =>
                          redirect(getIssuePath(Number(params.issueNumber), "overview")),
                      },
                      {
                        path: "overview",
                        lazy: async () => ({
                          Component: (await import("@/pages/issues/issue/overview"))
                            .IssueOverviewRoute,
                        }),
                      },
                      {
                        path: "body",
                        lazy: async () => ({
                          Component: (await import("@/pages/issues/issue/body")).IssueBodyRoute,
                        }),
                      },
                      {
                        path: "edit",
                        lazy: async () => ({
                          Component: (await import("@/pages/issues/issue/edit")).IssueEditRoute,
                        }),
                      },
                      {
                        path: "plan",
                        lazy: async () => ({
                          Component: (await import("@/pages/issues/issue/plan")).IssuePlanRoute,
                        }),
                      },
                      {
                        path: "activity",
                        lazy: async () => ({
                          Component: (await import("@/pages/issues/issue/activity"))
                            .IssueActivityRoute,
                        }),
                      },
                      {
                        path: "prompt",
                        lazy: async () => ({
                          Component: (await import("@/pages/issues/issue/prompt")).IssuePromptRoute,
                        }),
                      },
                      {
                        path: "relay",
                        lazy: async () => ({
                          Component: (await import("@/pages/issues/issue/relay")).IssueRelayRoute,
                        }),
                      },
                      {
                        path: "work",
                        lazy: async () => ({
                          Component: (await import("@/pages/issues/issue/work")).IssueWorkRoute,
                        }),
                      },
                      {
                        path: "commits/:sha?",
                        lazy: async () => ({
                          Component: (await import("@/pages/issues/issue/commits"))
                            .IssueCommitsRoute,
                        }),
                      },
                      {
                        path: "code",
                        loader: ({ params, request }) =>
                          redirect(
                            getIssueCodePath(params.issueNumber, new URL(request.url).search),
                          ),
                      },
                      {
                        path: "test",
                        lazy: async () => ({
                          Component: (await import("@/pages/issues/issue/test")).IssueTestRoute,
                        }),
                      },
                      {
                        path: "review",
                        lazy: async () => ({
                          Component: (await import("@/pages/issues/issue/review")).IssueReviewRoute,
                        }),
                      },
                      {
                        path: "pr",
                        lazy: async () => ({
                          Component: (await import("@/pages/issues/issue/pull-request"))
                            .IssuePullRequestRoute,
                        }),
                      },
                      {
                        path: "timeline",
                        lazy: async () => ({
                          Component: (await import("@/pages/issues/issue/timeline"))
                            .IssueTimelineRoute,
                        }),
                      },
                    ],
                  },
                ],
              },
              {
                path: "logs",
                children: [
                  {
                    index: true,
                    lazy: async () => ({
                      Component: (await import("@/pages/logs/list")).LogListRoute,
                    }),
                  },
                  {
                    path: ":role/:run",
                    lazy: async () => ({
                      Component: (await import("@/pages/logs/viewer")).LogViewerRoute,
                    }),
                  },
                ],
              },
              {
                path: "timeline",
                lazy: async () => ({
                  Component: (await import("@/pages/timeline/timeline")).TimelineRoute,
                }),
              },
              {
                path: "automation",
                lazy: async () => ({
                  Component: (await import("@/pages/automation/automation")).AutomationRoute,
                }),
              },
              {
                path: "how",
                lazy: async () => ({ Component: (await import("@/pages/how/how")).HowRoute }),
              },
              {
                path: "brain",
                lazy: async () => ({ Component: (await import("@/pages/brain/brain")).BrainRoute }),
              },
              {
                path: "eval",
                lazy: async () => ({ Component: (await import("@/pages/eval/eval")).EvalRoute }),
              },
              {
                path: "tests",
                lazy: async () => ({
                  Component: (await import("@/pages/tests/tests-layout")).TestsLayout,
                }),
                children: [
                  {
                    index: true,
                    lazy: async () => ({
                      Component: (await import("@/pages/tests/overview")).TestsOverviewRoute,
                    }),
                  },
                  {
                    path: "list",
                    lazy: async () => ({
                      Component: (await import("@/pages/tests/catalog")).TestCatalogRoute,
                    }),
                  },
                  {
                    path: "runs",
                    lazy: async () => ({
                      Component: (await import("@/pages/tests/runs")).TestRunsRoute,
                    }),
                  },
                  {
                    path: "reports",
                    lazy: async () => ({
                      Component: (await import("@/pages/tests/reports")).TestReportsRoute,
                    }),
                  },
                  {
                    path: "captures",
                    lazy: async () => ({
                      Component: (await import("@/pages/tests/captures")).TestCapturesRoute,
                    }),
                  },
                  {
                    path: "settings",
                    lazy: async () => ({
                      Component: (await import("@/pages/tests/settings")).TestSettingsRoute,
                    }),
                  },
                ],
              },
              {
                path: "skills",
                lazy: async () => ({
                  Component: (await import("@/pages/skills/skills-layout")).SkillsLayout,
                }),
                children: [
                  { index: true, loader: moveTo(SKILLS_LIST_PATH) },
                  {
                    path: "list",
                    lazy: async () => ({
                      Component: (await import("@/pages/skills/list")).SkillListRoute,
                    }),
                  },
                  {
                    path: "ontology",
                    lazy: async () => ({
                      Component: (await import("@/pages/skills/ontology")).SkillOntologyRoute,
                    }),
                  },
                  {
                    path: "pulls",
                    lazy: async () => ({
                      Component: (await import("@/pages/skills/pulls")).SkillPullsRoute,
                    }),
                  },
                  {
                    path: "repo",
                    lazy: async () => ({
                      Component: (await import("@/pages/skills/repo")).SkillsRepoRoute,
                    }),
                  },
                  {
                    path: "new",
                    lazy: async () => ({
                      Component: (await import("@/pages/skills/new")).NewSkillRoute,
                    }),
                  },
                  {
                    path: ":group/:name",
                    lazy: async () => ({
                      Component: (await import("@/pages/skills/detail")).SkillDetailRoute,
                    }),
                  },
                  {
                    path: ":group/:name/edit",
                    lazy: async () => ({
                      Component: (await import("@/pages/skills/edit")).SkillEditRoute,
                    }),
                  },
                ],
              },
              {
                path: "workspace",
                children: [
                  {
                    index: true,
                    lazy: async () => ({
                      Component: (await import("@/pages/workspace/list")).WorkspaceListRoute,
                    }),
                  },
                  {
                    path: ":workspaceName",
                    lazy: async () => ({
                      Component: (await import("@/pages/workspace/workspace-layout"))
                        .WorkspaceLayout,
                    }),
                    children: [
                      {
                        index: true,
                        loader: ({ params }) =>
                          redirect(getWorkspacePath(params.workspaceName ?? "", "chat")),
                      },
                      {
                        path: "chat",
                        lazy: async () => ({
                          Component: (await import("@/pages/workspace/chat")).WorkspaceChatRoute,
                        }),
                      },
                      {
                        path: "files",
                        lazy: async () => ({
                          Component: (await import("@/pages/workspace/files")).WorkspaceFilesRoute,
                        }),
                      },
                      {
                        path: "changes",
                        lazy: async () => ({
                          Component: (await import("@/pages/workspace/changes"))
                            .WorkspaceChangesRoute,
                        }),
                      },
                    ],
                  },
                ],
              },
              {
                path: "settings",
                lazy: async () => ({
                  Component: (await import("@/pages/settings/settings-layout")).SettingsLayout,
                }),
                children: [
                  { index: true, loader: moveTo(SETTINGS_SYSTEM_PATH) },
                  {
                    path: "system",
                    lazy: async () => ({
                      Component: (await import("@/pages/settings/system")).SettingsSystemRoute,
                    }),
                  },
                  {
                    path: "agent",
                    lazy: async () => ({
                      Component: (await import("@/pages/settings/agent")).SettingsAgentRoute,
                    }),
                  },
                  {
                    path: "project",
                    lazy: async () => ({
                      Component: (await import("@/pages/settings/project")).SettingsProjectRoute,
                    }),
                  },
                  {
                    path: "automation",
                    lazy: async () => ({
                      Component: (await import("@/pages/settings/automation"))
                        .SettingsAutomationRoute,
                    }),
                  },
                  {
                    path: "skills",
                    lazy: async () => ({
                      Component: (await import("@/pages/settings/skills")).SettingsSkillsRoute,
                    }),
                  },
                  {
                    path: "mcp",
                    lazy: async () => ({
                      Component: (await import("@/pages/settings/mcp")).SettingsMcpRoute,
                    }),
                  },
                ],
              },
              { path: "*", loader: showNotFound },
            ],
          },
          {
            path: "token",
            lazy: async () => ({ Component: (await import("@/pages/token/token")).TokenRoute }),
          },
        ],
      },
      { path: "board", loader: moveTo(ISSUES_PATH) },
      { path: "board/flow", loader: moveTo(ISSUES_FLOW_PATH) },
      { path: "board/person", loader: moveTo(ISSUES_PERSON_PATH) },
      {
        path: "board/issue/:issueNumber/:tab?",
        loader: ({ params }) =>
          redirect(getIssuePath(Number(params.issueNumber), params.tab ?? "overview")),
      },
      { path: "board/timeline", loader: moveTo(TIMELINE_PATH) },
      { path: "control", loader: moveTo(AUTOMATION_PATH) },
      { path: "control/automation", loader: moveTo(AUTOMATION_PATH) },
      { path: "control/new-issue", loader: moveTo(NEW_ISSUE_PATH) },
      { path: "control/token", loader: moveTo(TOKEN_PATH) },
      { path: "platform", loader: moveTo(SETTINGS_SYSTEM_PATH) },
      { path: "runs/*", loader: moveWithQuery(LOGS_PATH) },
      { path: "pulls/*", loader: moveWithQuery(ISSUES_PATH) },
    ],
  },
]);
