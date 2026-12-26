import { createHashRouter, type LoaderFunctionArgs, type Params, redirect } from "react-router-dom";

import { RouteError } from "@/components/errors/error-boundaries";
import { AppLayout } from "@/components/layouts/app-layout";
import { RouteLoading } from "@/components/layouts/route-loading";
import { issueNumberOfBranch } from "@/config/dashboard";
import { AUTOMATION_PATH, ISSUES_FLOW_PATH, ISSUES_PATH, ISSUES_PERSON_PATH, LOGS_PATH, NEW_ISSUE_PATH, SETTINGS_SYSTEM_PATH, SKILLS_LIST_PATH, TIMELINE_PATH, TOKEN_PATH, filesPathOfIssueCode, issuePath, workspacePath } from "@/config/paths";
import { flowStageOf } from "@/features/dashboard/utils/flow-stage";
import { requireAuth } from "@/lib/auth";

/** 맞는 화면이 없는 주소입니다. 가까운 오류 화면(RouteError)이 메뉴를 남긴 채 「이 주소에 맞는 화면이 없어요」를 보여 줍니다. */
function notFound(): never {
  throw new Response(null, { status: 404 });
}

/** 주소의 이슈 번호가 숫자가 아니면 GitHub 에 묻지 않고 없는 주소로 알립니다. */
function requireIssueNumber({ params }: LoaderFunctionArgs): null {
  if (issueNumberOfBranch(`claude/issue-${params.issueNumber}`) === null) {
    notFound();
  }
  return null;
}

/** 주소의 단계 이름이 흐름에 없는 단계면 없는 주소로 알립니다. */
function requireFlowStage({ params }: LoaderFunctionArgs): null {
  if (flowStageOf(params.stage) === null) {
    notFound();
  }
  return null;
}

/** 옮긴 주소입니다. 즐겨찾기와 예전 링크가 같은 화면으로 열리게 새 주소로 넘깁니다. */
function moved(to: (params: Params) => string): (args: LoaderFunctionArgs) => Response {
  return ({ params }: LoaderFunctionArgs): Response => redirect(to(params));
}

/** 다른 메뉴로 합친 화면의 주소입니다. 아래 주소(/runs/…)는 버리고 ? 뒤는 그대로 들고 넘깁니다. */
function merged(to: string): (args: LoaderFunctionArgs) => Response {
  return ({ request }: LoaderFunctionArgs): Response => redirect(`${to}${new URL(request.url).search}`);
}

// GitHub Pages 는 하위 주소를 index.html 로 돌려주지 않으므로 # 뒤에 경로를 둔다
export const router: ReturnType<typeof createHashRouter> = createHashRouter([
  {
    path: "/",
    Component: AppLayout,
    ErrorBoundary: RouteError,
    HydrateFallback: RouteLoading,
    children: [
      {
        // 「지금」 줄은 토큰 화면과 다른 화면이 함께 쓴다. 따로 두면 두 곳을 오갈 때마다 줄이 새로 붙어 보드를 다시 읽는다
        lazy: async () => {
          const module = await import("@/pages/now-layout/now-layout");
          return { Component: module.NowLayout };
        },
        children: [
          {
            loader: requireAuth,
            ErrorBoundary: RouteError,
            children: [
              {
                index: true,
                lazy: async () => {
                  const module = await import("@/pages/home/home");
                  return { Component: module.HomeRoute };
                },
              },
              {
                path: "files",
                lazy: async () => {
                  const module = await import("@/pages/files/files");
                  return { Component: module.FilesRoute };
                },
              },
              {
                path: "issues",
                children: [
                  {
                    lazy: async () => {
                      const module = await import("@/pages/issues/issues-layout");
                      return { Component: module.IssuesLayout };
                    },
                    children: [
                      {
                        index: true,
                        lazy: async () => {
                          const module = await import("@/pages/issues/list");
                          return { Component: module.IssueListRoute };
                        },
                      },
                      {
                        path: "flow",
                        lazy: async () => {
                          const module = await import("@/pages/issues/flow");
                          return { Component: module.FlowRoute };
                        },
                      },
                      {
                        path: "flow/:stage", loader: requireFlowStage,
                        lazy: async () => {
                          const module = await import("@/pages/issues/flow-stage");
                          return { Component: module.FlowStageRoute };
                        },
                      },
                      {
                        path: "person",
                        lazy: async () => {
                          const module = await import("@/pages/issues/person");
                          return { Component: module.PersonRoute };
                        },
                      },
                      {
                        path: "drafts",
                        lazy: async () => {
                          const module = await import("@/pages/issues/drafts");
                          return { Component: module.DraftsRoute };
                        },
                      },
                    ],
                  },
                  {
                    path: "new",
                    lazy: async () => {
                      const module = await import("@/pages/issues/new");
                      return { Component: module.NewIssueRoute };
                    },
                  },
                  {
                    path: ":issueNumber",
                    loader: requireIssueNumber,
                    lazy: async () => {
                      const module = await import("@/pages/issues/issue/issue-layout");
                      return { Component: module.IssueLayout };
                    },
                    children: [
                      { index: true, loader: moved((params: Params): string => issuePath(Number(params.issueNumber), "overview")) },
                      {
                        path: "overview",
                        lazy: async () => {
                          const module = await import("@/pages/issues/issue/overview");
                          return { Component: module.IssueOverviewRoute };
                        },
                      },
                      {
                        path: "body",
                        lazy: async () => {
                          const module = await import("@/pages/issues/issue/body");
                          return { Component: module.IssueBodyRoute };
                        },
                      },
                      {
                        path: "edit",
                        lazy: async () => {
                          const module = await import("@/pages/issues/issue/edit");
                          return { Component: module.IssueEditRoute };
                        },
                      },
                      {
                        path: "plan",
                        lazy: async () => {
                          const module = await import("@/pages/issues/issue/plan");
                          return { Component: module.IssuePlanRoute };
                        },
                      },
                      {
                        path: "activity",
                        lazy: async () => {
                          const module = await import("@/pages/issues/issue/activity");
                          return { Component: module.IssueActivityRoute };
                        },
                      },
                      {
                        path: "prompt",
                        lazy: async () => {
                          const module = await import("@/pages/issues/issue/prompt");
                          return { Component: module.IssuePromptRoute };
                        },
                      },
                      {
                        path: "relay",
                        lazy: async () => {
                          const module = await import("@/pages/issues/issue/relay");
                          return { Component: module.IssueRelayRoute };
                        },
                      },
                      {
                        path: "work",
                        lazy: async () => {
                          const module = await import("@/pages/issues/issue/work");
                          return { Component: module.IssueWorkRoute };
                        },
                      },
                      {
                        path: "commits/:sha?",
                        lazy: async () => {
                          const module = await import("@/pages/issues/issue/commits");
                          return { Component: module.IssueCommitsRoute };
                        },
                      },
                      // 「코드」 탭은 「파일」 메뉴로 옮겼다. 예전 주소의 파일, 보는 방식, 줄을 그대로 들고 그 이슈의 작업 브랜치로 넘긴다
                      {
                        path: "code",
                        loader: ({ params, request }: LoaderFunctionArgs): Response => redirect(filesPathOfIssueCode(params.issueNumber, new URL(request.url).search)),
                      },
                      {
                        path: "test",
                        lazy: async () => {
                          const module = await import("@/pages/issues/issue/test");
                          return { Component: module.IssueTestRoute };
                        },
                      },
                      {
                        path: "review",
                        lazy: async () => {
                          const module = await import("@/pages/issues/issue/review");
                          return { Component: module.IssueReviewRoute };
                        },
                      },
                      {
                        path: "pr",
                        lazy: async () => {
                          const module = await import("@/pages/issues/issue/pull-request");
                          return { Component: module.IssuePullRequestRoute };
                        },
                      },
                      {
                        path: "timeline",
                        lazy: async () => {
                          const module = await import("@/pages/issues/issue/timeline");
                          return { Component: module.IssueTimelineRoute };
                        },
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
                    lazy: async () => {
                      const module = await import("@/pages/logs/list");
                      return { Component: module.LogListRoute };
                    },
                  },
                  {
                    path: ":role/:run",
                    lazy: async () => {
                      const module = await import("@/pages/logs/viewer");
                      return { Component: module.LogViewerRoute };
                    },
                  },
                ],
              },
              {
                path: "timeline",
                lazy: async () => {
                  const module = await import("@/pages/timeline/timeline");
                  return { Component: module.TimelineRoute };
                },
              },
              {
                path: "automation",
                lazy: async () => {
                  const module = await import("@/pages/automation/automation");
                  return { Component: module.AutomationRoute };
                },
              },
              {
                path: "how",
                lazy: async () => {
                  const module = await import("@/pages/how/how");
                  return { Component: module.HowRoute };
                },
              },
              {
                path: "brain",
                lazy: async () => {
                  const module = await import("@/pages/brain/brain");
                  return { Component: module.BrainRoute };
                },
              },
              {
                path: "eval",
                lazy: async () => {
                  const module = await import("@/pages/eval/eval");
                  return { Component: module.EvalRoute };
                },
              },
              {
                path: "tests",
                lazy: async () => {
                  const module = await import("@/pages/tests/tests-layout");
                  return { Component: module.TestsLayout };
                },
                children: [
                  {
                    index: true,
                    lazy: async () => {
                      const module = await import("@/pages/tests/overview");
                      return { Component: module.TestsOverviewRoute };
                    },
                  },
                  {
                    path: "list",
                    lazy: async () => {
                      const module = await import("@/pages/tests/catalog");
                      return { Component: module.TestCatalogRoute };
                    },
                  },
                  {
                    path: "runs",
                    lazy: async () => {
                      const module = await import("@/pages/tests/runs");
                      return { Component: module.TestRunsRoute };
                    },
                  },
                  {
                    path: "reports",
                    lazy: async () => {
                      const module = await import("@/pages/tests/reports");
                      return { Component: module.TestReportsRoute };
                    },
                  },
                  {
                    path: "captures",
                    lazy: async () => {
                      const module = await import("@/pages/tests/captures");
                      return { Component: module.TestCapturesRoute };
                    },
                  },
                  {
                    path: "settings",
                    lazy: async () => {
                      const module = await import("@/pages/tests/settings");
                      return { Component: module.TestSettingsRoute };
                    },
                  },
                ],
              },
              {
                path: "skills",
                lazy: async () => {
                  const module = await import("@/pages/skills/skills-layout");
                  return { Component: module.SkillsLayout };
                },
                children: [
                  { index: true, loader: moved((): string => SKILLS_LIST_PATH) },
                  {
                    path: "list",
                    lazy: async () => {
                      const module = await import("@/pages/skills/list");
                      return { Component: module.SkillListRoute };
                    },
                  },
                  {
                    path: "ontology",
                    lazy: async () => {
                      const module = await import("@/pages/skills/ontology");
                      return { Component: module.SkillOntologyRoute };
                    },
                  },
                  {
                    path: "pulls",
                    lazy: async () => {
                      const module = await import("@/pages/skills/pulls");
                      return { Component: module.SkillPullsRoute };
                    },
                  },
                  {
                    path: "repo",
                    lazy: async () => {
                      const module = await import("@/pages/skills/repo");
                      return { Component: module.SkillsRepoRoute };
                    },
                  },
                  {
                    path: "new",
                    lazy: async () => {
                      const module = await import("@/pages/skills/new");
                      return { Component: module.NewSkillRoute };
                    },
                  },
                  {
                    path: ":group/:name",
                    lazy: async () => {
                      const module = await import("@/pages/skills/detail");
                      return { Component: module.SkillDetailRoute };
                    },
                  },
                  {
                    path: ":group/:name/edit",
                    lazy: async () => {
                      const module = await import("@/pages/skills/edit");
                      return { Component: module.SkillEditRoute };
                    },
                  },
                ],
              },
              {
                path: "workspace",
                children: [
                  {
                    index: true,
                    lazy: async () => {
                      const module = await import("@/pages/workspace/list");
                      return { Component: module.WorkspaceListRoute };
                    },
                  },
                  {
                    path: ":workspaceName",
                    lazy: async () => {
                      const module = await import("@/pages/workspace/workspace-layout");
                      return { Component: module.WorkspaceLayout };
                    },
                    children: [
                      { index: true, loader: moved((params: Params): string => workspacePath(params.workspaceName ?? "", "chat")) },
                      {
                        path: "chat",
                        lazy: async () => {
                          const module = await import("@/pages/workspace/chat");
                          return { Component: module.WorkspaceChatRoute };
                        },
                      },
                      {
                        path: "files",
                        lazy: async () => {
                          const module = await import("@/pages/workspace/files");
                          return { Component: module.WorkspaceFilesRoute };
                        },
                      },
                      {
                        path: "changes",
                        lazy: async () => {
                          const module = await import("@/pages/workspace/changes");
                          return { Component: module.WorkspaceChangesRoute };
                        },
                      },
                    ],
                  },
                ],
              },
              {
                path: "settings",
                lazy: async () => {
                  const module = await import("@/pages/settings/settings-layout");
                  return { Component: module.SettingsLayout };
                },
                children: [
                  { index: true, loader: moved((): string => SETTINGS_SYSTEM_PATH) },
                  {
                    path: "system",
                    lazy: async () => {
                      const module = await import("@/pages/settings/system");
                      return { Component: module.SettingsSystemRoute };
                    },
                  },
                  {
                    path: "agent",
                    lazy: async () => {
                      const module = await import("@/pages/settings/agent");
                      return { Component: module.SettingsAgentRoute };
                    },
                  },
                  {
                    path: "project",
                    lazy: async () => {
                      const module = await import("@/pages/settings/project");
                      return { Component: module.SettingsProjectRoute };
                    },
                  },
                  {
                    path: "automation",
                    lazy: async () => {
                      const module = await import("@/pages/settings/automation");
                      return { Component: module.SettingsAutomationRoute };
                    },
                  },
                  {
                    path: "skills",
                    lazy: async () => {
                      const module = await import("@/pages/settings/skills");
                      return { Component: module.SettingsSkillsRoute };
                    },
                  },
                  {
                    path: "mcp",
                    lazy: async () => {
                      const module = await import("@/pages/settings/mcp");
                      return { Component: module.SettingsMcpRoute };
                    },
                  },
                ],
              },
              // 없는 주소(없는 탭 포함). 앱 셸 안에서 알려 메뉴가 남는다
              { path: "*", loader: notFound },
            ],
          },
          {
            path: "token",
            lazy: async () => {
              const module = await import("@/pages/token/token");
              return { Component: module.TokenRoute };
            },
          },
        ],
      },
      // 예전 주소 — 메뉴를 도메인별로 나누기 전의 board/control 과 작업 공간 이전 이름
      { path: "board", loader: moved((): string => ISSUES_PATH) },
      { path: "board/flow", loader: moved((): string => ISSUES_FLOW_PATH) },
      { path: "board/person", loader: moved((): string => ISSUES_PERSON_PATH) },
      { path: "board/issue/:issueNumber/:tab?", loader: moved((params: Params): string => issuePath(Number(params.issueNumber), params.tab ?? "overview")) },
      { path: "board/timeline", loader: moved((): string => TIMELINE_PATH) },
      { path: "control", loader: moved((): string => AUTOMATION_PATH) },
      { path: "control/automation", loader: moved((): string => AUTOMATION_PATH) },
      { path: "control/new-issue", loader: moved((): string => NEW_ISSUE_PATH) },
      { path: "control/token", loader: moved((): string => TOKEN_PATH) },
      { path: "platform", loader: moved((): string => SETTINGS_SYSTEM_PATH) },
      // 「실행」 메뉴는 「로그」로, 「PR」 메뉴는 「이슈」로 합쳤다
      { path: "runs/*", loader: merged(LOGS_PATH) },
      { path: "pulls/*", loader: merged(ISSUES_PATH) },
    ],
  },
]);
