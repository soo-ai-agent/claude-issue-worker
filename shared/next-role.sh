WORK_WORKFLOW="$CLAUDE_WORK_WORKFLOW"
if [ -z "$WORK_WORKFLOW" ]; then
  WORK_WORKFLOW="claude-work.yml"
fi
TEST_WORKFLOW="$CLAUDE_TEST_WORKFLOW"
if [ -z "$TEST_WORKFLOW" ]; then
  TEST_WORKFLOW="claude-test.yml"
fi
REVIEW_WORKFLOW="$CLAUDE_REVIEW_WORKFLOW"
if [ -z "$REVIEW_WORKFLOW" ]; then
  REVIEW_WORKFLOW="claude-review.yml"
fi

EVAL_WORKFLOW="$CLAUDE_EVAL_WORKFLOW"
if [ -z "$EVAL_WORKFLOW" ]; then
  EVAL_WORKFLOW="claude-eval.yml"
fi

if [ -z "$REVIEW_TITLE" ]; then
  REVIEW_TITLE="🔍 Claude 코드 리뷰"
fi
if [ -z "$TEST_TITLE" ]; then
  TEST_TITLE="🧪 Claude 테스트"
fi
TEST_FAILED_TEXT="❌ 실패"
TEST_FAILED_TITLE="${TEST_TITLE} — ${TEST_FAILED_TEXT}"

has_tester() {
  [ -f ".github/workflows/${TEST_WORKFLOW}" ]
}

start_next_role_after_work() {
  local pr_number="$1"
  if has_tester; then
    NEXT_ROLE_ERROR="일꾼이 테스트를 시작하지 못해 멈췄어요."
    NEXT_ROLE_ERROR_WHY="테스터(${TEST_WORKFLOW})를 띄우지 못했어요. 테스트 없이 리뷰로 넘기지 않아요."
    if ! start_workflow "$TEST_WORKFLOW" "pr_number=${pr_number}"; then
      return 1
    fi
    echo "테스터를 띄웠어요 — 통과하면 테스터가 리뷰어를 띄워요"
    return 0
  fi
  NEXT_ROLE_ERROR="일꾼이 리뷰를 시작하지 못해 멈췄어요."
  NEXT_ROLE_ERROR_WHY="리뷰어(${REVIEW_WORKFLOW})를 띄우지 못했어요."
  start_workflow "$REVIEW_WORKFLOW" "pr_number=${pr_number}"
}

# github.token 으로 올린 push 와 연 PR 은 claude-eval 의 pull_request 를 띄우지 않아요.
# 스킬이나 평가 사례를 고쳤으면 PR 브랜치에서 직접 띄우고, 결과를 이 PR 의 결과로 남기게 해요
start_eval_if_skills_changed() {
  local pr_number="$1" branch="$2" since_commit="$3"
  if [ ! -f ".github/workflows/${EVAL_WORKFLOW}" ]; then
    return 0
  fi
  if [ -z "$(git diff --name-only "$since_commit" HEAD -- .claude/skills .claude/evals)" ]; then
    return 0
  fi
  if WORKFLOW_REF="$branch" start_workflow "$EVAL_WORKFLOW" "pr_number=${pr_number}"; then
    echo "스킬이 바뀌어 Eval(${EVAL_WORKFLOW})을 띄웠어요"
  else
    echo "⚠ Eval(${EVAL_WORKFLOW})을 띄우지 못했어요. Actions 탭에서 ${branch} 로 직접 띄워 주세요." >&2
  fi
}

start_next_role_after_test() {
  local pr_number="$1"
  start_workflow "$REVIEW_WORKFLOW" "pr_number=${pr_number}"
}

tester_runs_first() {
  if [ "$CLAUDE_EVENT_NAME" != "pull_request" ]; then
    return 1
  fi
  has_tester
}

read_pr_comments() {
  local pr_number="$1" page=1 comments_in_page
  echo '[]' > /tmp/pr-comments.json
  while true; do
    if ! github_api GET "issues/${pr_number}/comments?per_page=100&page=${page}" > /tmp/pr-comments-page.json; then
      return 1
    fi
    if ! comments_in_page=$(node -e '
const fs = require("fs");

const ALL_COMMENTS_FILE = "/tmp/pr-comments.json";
const PAGE_FILE = "/tmp/pr-comments-page.json";

const allComments = JSON.parse(fs.readFileSync(ALL_COMMENTS_FILE, "utf8"));
const pageComments = JSON.parse(fs.readFileSync(PAGE_FILE, "utf8"));
fs.writeFileSync(ALL_COMMENTS_FILE, JSON.stringify(allComments.concat(pageComments)));
console.log(pageComments.length);
'); then
      return 1
    fi
    if [ "$comments_in_page" -lt 100 ]; then
      return 0
    fi
    page=$((page + 1))
  done
}

count_comments_with_title() {
  local pr_number="$1" title="$2"
  read_pr_comments "$pr_number"
  node -e '
const fs = require("fs");

const title = process.argv[1];
const comments = JSON.parse(fs.readFileSync("/tmp/pr-comments.json", "utf8"));

let count = 0;
for (const comment of comments) {
  if (comment.body.startsWith("## " + title)) {
    count = count + 1;
  }
}
console.log(count);
' "$title"
}

# 쓰기: ask_worker_to_fix <앞선 회차> <고칠 내용 파일> <상한에서 멈출 때 무슨 일> <일꾼을 못 띄울 때 무슨 일> [마지막 결과의 까닭]
ask_worker_to_fix() {
  local rounds_so_far="$1" fix_request_file="$2" message_at_max_rounds="$3" message_if_start_fails="$4" last_reason="$5"
  local why="일꾼이 여러 번 고쳤지만 아직 풀리지 않았어요. 남은 문제는 바로 위 결과에 있어요."
  if [ -n "$last_reason" ]; then
    why="일꾼이 여러 번 고쳤지만 아직 풀리지 않았어요. 마지막 결과: ${last_reason}"
  fi
  if [ "$rounds_so_far" -ge "$(max_rounds)" ]; then
    halt_pr "$PR_NUMBER" "$message_at_max_rounds" \
      "$why" \
      "이 PR 의 이슈에 코멘트로 어떻게 할지 알려 주세요. 코멘트를 남기면 일꾼이 다시 시작해요."
    return 0
  fi

  if ! start_workflow "$WORK_WORKFLOW" "node=fix" "prompt=$(cat "$fix_request_file")" "branch=${SOURCE_BRANCH}" \
    "context_type=pr" "context_number=${PR_NUMBER}"; then
    tell_pr_and_stop "$message_if_start_fails" "일꾼(${WORK_WORKFLOW})을 띄우지 못했어요." \
      "이 PR 의 이슈에 코멘트로 어떻게 할지 알려 주세요. 코멘트를 남기면 일꾼이 다시 시작해요."
  fi
  set_step_label "$PR_NUMBER" claude-fixing
  echo "재작업 트리거됨 (앞선 ${rounds_so_far}회)"
}

print_earlier_fix_requests() {
  local pr_number="$1"
  if ! read_pr_comments "$pr_number"; then
    return 0
  fi
  node -e '
const fs = require("fs");

const titles = process.argv.slice(1);
const comments = JSON.parse(fs.readFileSync("/tmp/pr-comments.json", "utf8"));

function startsWithOneOfTitles(text) {
  for (const title of titles) {
    if (text.startsWith("## " + title)) {
      return true;
    }
  }
  return false;
}

const fixRequests = [];
for (const comment of comments) {
  if (startsWithOneOfTitles(comment.body)) {
    fixRequests.push(comment.body);
  }
}

const lastOneIsThisTask = 1;
const earlierRequests = fixRequests.slice(0, fixRequests.length - lastOneIsThisTask);

if (earlierRequests.length > 0) {
  console.log("## 앞선 회차의 지적\n");
  console.log("아래는 이미 한 번씩 고치려 했던 지적이다. 같은 지적이 이번에도 있으면 지난번과 다른 방법으로 고쳐라.\n");
  let round = 1;
  for (const text of earlierRequests) {
    const textWithSmallerTitles = text.replace(/^## /gm, "#### ");
    console.log("### " + round + "회차\n");
    console.log(textWithSmallerTitles + "\n");
    round = round + 1;
  }
}
' "$REVIEW_TITLE" "$TEST_FAILED_TITLE"
}

# 양의 정수(0 으로 시작하지 않는 숫자, 대시보드 검사와 같다)가 아니면 기본값 3 을 쓴다.
# 숫자가 아닌 값으로 [ -ge ] 가 실패하면 재작업이 끝없이 돈다
max_rounds() {
  case "$CLAUDE_MAX_ROUNDS" in
    '' | *[!0-9]* | 0*) echo 3 ;;
    *) echo "$CLAUDE_MAX_ROUNDS" ;;
  esac
}
