import { createHashRouter, type LoaderFunctionArgs, redirect } from "react-router-dom";

import { AutomationRoute } from "@/app/routes/automation";
import { BrainRoute } from "@/app/routes/brain";
import { EvalRoute } from "@/app/routes/eval";
import { FilesRoute } from "@/app/routes/files";
import { HomeRoute } from "@/app/routes/home";
import { HowRoute } from "@/app/routes/how";
import { DraftsRoute } from "@/app/routes/issues/drafts";
import { FlowRoute } from "@/app/routes/issues/flow";
import { FlowStageRoute } from "@/app/routes/issues/flow-stage";
import { IssueActivityRoute } from "@/app/routes/issues/issue/activity";
import { IssueEditRoute } from "@/app/routes/issues/issue/edit";
import { IssueLayout } from "@/app/routes/issues/issue/issue-layout";
import { IssueCommitsRoute } from "@/app/routes/issues/issue/commits";
import { IssueBodyRoute } from "@/app/routes/issues/issue/body";
import { IssueOverviewRoute } from "@/app/routes/issues/issue/overview";
import { IssuePlanRoute } from "@/app/routes/issues/issue/plan";
import { IssuePromptRoute } from "@/app/routes/issues/issue/prompt";
import { IssuePullRequestRoute } from "@/app/routes/issues/issue/pull-request";
import { IssueRelayRoute } from "@/app/routes/issues/issue/relay";
import { IssueReviewRoute } from "@/app/routes/issues/issue/review";
import { IssueTestRoute } from "@/app/routes/issues/issue/test";
import { IssueTimelineRoute } from "@/app/routes/issues/issue/timeline";
import { IssueWorkRoute } from "@/app/routes/issues/issue/work";
import { IssuesLayout } from "@/app/routes/issues/issues-layout";
import { IssueListRoute } from "@/app/routes/issues/list";
import { NewIssueRoute } from "@/app/routes/issues/new";
import { LogListRoute } from "@/app/routes/logs/list";
import { LogViewerRoute } from "@/app/routes/logs/viewer";
import { PersonRoute } from "@/app/routes/issues/person";
import { SettingsAgentRoute } from "@/app/routes/settings/agent";
import { SettingsAutomationRoute } from "@/app/routes/settings/automation";
import { SettingsMcpRoute } from "@/app/routes/settings/mcp";
import { SettingsProjectRoute } from "@/app/routes/settings/project";
import { SettingsLayout } from "@/app/routes/settings/settings-layout";
import { SettingsSkillsRoute } from "@/app/routes/settings/skills";
import { SettingsSystemRoute } from "@/app/routes/settings/system";
import { SkillDetailRoute } from "@/app/routes/skills/detail";
import { SkillEditRoute } from "@/app/routes/skills/edit";
import { SkillListRoute } from "@/app/routes/skills/list";
import { NewSkillRoute } from "@/app/routes/skills/new";
import { SkillOntologyRoute } from "@/app/routes/skills/ontology";
import { SkillPullsRoute } from "@/app/routes/skills/pulls";
import { SkillsRepoRoute } from "@/app/routes/skills/repo";
import { SkillsLayout } from "@/app/routes/skills/skills-layout";
import { TestCapturesRoute } from "@/app/routes/tests/captures";
import { TestCatalogRoute } from "@/app/routes/tests/catalog";
import { TestsOverviewRoute } from "@/app/routes/tests/overview";
import { TestReportsRoute } from "@/app/routes/tests/reports";
import { TestRunsRoute } from "@/app/routes/tests/runs";
import { TestSettingsRoute } from "@/app/routes/tests/settings";
import { TestsLayout } from "@/app/routes/tests/tests-layout";
import { TimelineRoute } from "@/app/routes/timeline";
import { WorkspaceChangesRoute } from "@/app/routes/workspace/changes";
import { WorkspaceChatRoute } from "@/app/routes/workspace/chat";
import { WorkspaceFilesRoute } from "@/app/routes/workspace/files";
import { WorkspaceListRoute } from "@/app/routes/workspace/list";
import { WorkspaceLayout } from "@/app/routes/workspace/workspace-layout";
import { TokenRoute } from "@/app/routes/token";
import { RouteError } from "@/components/errors/route-error";
// 「지금」 줄의 CSS 가 전처럼 앱 셸 바로 앞에 실리게 이 자리에서 부른다. 순서를 바꾸면 화면마다의 CSS 와 앞뒤가 바뀐다
import { NowLayout } from "@/app/routes/now-layout";
import { AppLayout } from "@/components/layouts/app-layout";
import {
  AUTOMATION_PATH, ISSUES_FLOW_PATH, ISSUES_PATH, ISSUES_PERSON_PATH, LOGS_PATH, NEW_ISSUE_PATH, SETTINGS_SYSTEM_PATH, SKILLS_LIST_PATH, TIMELINE_PATH, TOKEN_PATH,
  filesPathOfIssueCode, issueNumberOfBranch, issuePath, workspacePath,
} from "@/config/dashboard";
import { flowStageOf } from "@/features/dashboard/utils/flow-stage";
import { loadToken } from "@/lib/token";

function requireToken(): null {
  if (loadToken() === "") {
    throw redirect(TOKEN_PATH);
  }
  return null;
}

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
function moved(to: (params: LoaderFunctionArgs["params"]) => string): (args: LoaderFunctionArgs) => Response {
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
    children: [
      {
        // 「지금」 줄은 토큰 화면과 다른 화면이 함께 쓴다. 따로 두면 두 곳을 오갈 때마다 줄이 새로 붙어 보드를 다시 읽는다
        Component: NowLayout,
        children: [
          {
            loader: requireToken,
            ErrorBoundary: RouteError,
            children: [
              { index: true, Component: HomeRoute },
              { path: "files", Component: FilesRoute },
              {
                path: "issues",
                children: [
                  {
                    Component: IssuesLayout,
                    children: [
                      { index: true, Component: IssueListRoute },
                      { path: "flow", Component: FlowRoute },
                      { path: "flow/:stage", loader: requireFlowStage, Component: FlowStageRoute },
                      { path: "person", Component: PersonRoute },
                      { path: "drafts", Component: DraftsRoute },
                    ],
                  },
                  { path: "new", Component: NewIssueRoute },
                  {
                    path: ":issueNumber",
                    loader: requireIssueNumber,
                    Component: IssueLayout,
                    children: [
                      { index: true, loader: moved((params) => issuePath(Number(params.issueNumber), "overview")) },
                      { path: "overview", Component: IssueOverviewRoute },
                      { path: "body", Component: IssueBodyRoute },
                      { path: "edit", Component: IssueEditRoute },
                      { path: "plan", Component: IssuePlanRoute },
                      { path: "activity", Component: IssueActivityRoute },
                      { path: "prompt", Component: IssuePromptRoute },
                      { path: "relay", Component: IssueRelayRoute },
                      { path: "work", Component: IssueWorkRoute },
                      { path: "commits/:sha?", Component: IssueCommitsRoute },
                      // 「코드」 탭은 「파일」 메뉴로 옮겼다. 예전 주소의 파일, 보는 방식, 줄을 그대로 들고 그 이슈의 작업 브랜치로 넘긴다
                      {
                        path: "code",
                        loader: ({ params, request }: LoaderFunctionArgs): Response =>
                          redirect(filesPathOfIssueCode(params.issueNumber, new URL(request.url).search)),
                      },
                      { path: "test", Component: IssueTestRoute },
                      { path: "review", Component: IssueReviewRoute },
                      { path: "pr", Component: IssuePullRequestRoute },
                      { path: "timeline", Component: IssueTimelineRoute },
                    ],
                  },
                ],
              },
              {
                path: "logs",
                children: [
                  { index: true, Component: LogListRoute },
                  { path: ":role/:run", Component: LogViewerRoute },
                ],
              },
              { path: "timeline", Component: TimelineRoute },
              { path: "automation", Component: AutomationRoute },
              { path: "how", Component: HowRoute },
              { path: "brain", Component: BrainRoute },
              { path: "eval", Component: EvalRoute },
              {
                path: "tests",
                Component: TestsLayout,
                children: [
                  { index: true, Component: TestsOverviewRoute },
                  { path: "list", Component: TestCatalogRoute },
                  { path: "runs", Component: TestRunsRoute },
                  { path: "reports", Component: TestReportsRoute },
                  { path: "captures", Component: TestCapturesRoute },
                  { path: "settings", Component: TestSettingsRoute },
                ],
              },
              {
                path: "skills",
                Component: SkillsLayout,
                children: [
                  { index: true, loader: moved(() => SKILLS_LIST_PATH) },
                  { path: "list", Component: SkillListRoute },
                  { path: "ontology", Component: SkillOntologyRoute },
                  { path: "pulls", Component: SkillPullsRoute },
                  { path: "repo", Component: SkillsRepoRoute },
                  { path: "new", Component: NewSkillRoute },
                  { path: ":group/:name", Component: SkillDetailRoute },
                  { path: ":group/:name/edit", Component: SkillEditRoute },
                ],
              },
              {
                path: "workspace",
                children: [
                  { index: true, Component: WorkspaceListRoute },
                  {
                    path: ":workspaceName",
                    Component: WorkspaceLayout,
                    children: [
                      { index: true, loader: moved((params) => workspacePath(params.workspaceName ?? "", "chat")) },
                      { path: "chat", Component: WorkspaceChatRoute },
                      { path: "files", Component: WorkspaceFilesRoute },
                      { path: "changes", Component: WorkspaceChangesRoute },
                    ],
                  },
                ],
              },
              {
                path: "settings",
                Component: SettingsLayout,
                children: [
                  { index: true, loader: moved(() => SETTINGS_SYSTEM_PATH) },
                  { path: "system", Component: SettingsSystemRoute },
                  { path: "agent", Component: SettingsAgentRoute },
                  { path: "project", Component: SettingsProjectRoute },
                  { path: "automation", Component: SettingsAutomationRoute },
                  { path: "skills", Component: SettingsSkillsRoute },
                  { path: "mcp", Component: SettingsMcpRoute },
                ],
              },
              // 없는 주소(없는 탭 포함). 앱 셸 안에서 알려 메뉴가 남는다
              { path: "*", loader: notFound },
            ],
          },
          { path: "token", Component: TokenRoute },
        ],
      },
      // 예전 주소 — 메뉴를 도메인별로 나누기 전의 board/control 과 작업 공간 이전 이름
      { path: "board", loader: moved(() => ISSUES_PATH) },
      { path: "board/flow", loader: moved(() => ISSUES_FLOW_PATH) },
      { path: "board/person", loader: moved(() => ISSUES_PERSON_PATH) },
      { path: "board/issue/:issueNumber/:tab?", loader: moved((params) => issuePath(Number(params.issueNumber), params.tab ?? "overview")) },
      { path: "board/timeline", loader: moved(() => TIMELINE_PATH) },
      { path: "control", loader: moved(() => AUTOMATION_PATH) },
      { path: "control/automation", loader: moved(() => AUTOMATION_PATH) },
      { path: "control/new-issue", loader: moved(() => NEW_ISSUE_PATH) },
      { path: "control/token", loader: moved(() => TOKEN_PATH) },
      { path: "platform", loader: moved(() => SETTINGS_SYSTEM_PATH) },
      // 「실행」 메뉴는 「로그」로, 「PR」 메뉴는 「이슈」로 합쳤다
      { path: "runs/*", loader: merged(LOGS_PATH) },
      { path: "pulls/*", loader: merged(ISSUES_PATH) },
    ],
  },
]);
