WORK_WORKFLOW="${CLAUDE_WORK_WORKFLOW:-claude-work.yml}"
TEST_WORKFLOW="${CLAUDE_TEST_WORKFLOW:-claude-test.yml}"
REVIEW_WORKFLOW="${CLAUDE_REVIEW_WORKFLOW:-claude-review.yml}"
EVAL_WORKFLOW="${CLAUDE_EVAL_WORKFLOW:-claude-eval.yml}"

# 회차를 셀 때도, 대시보드도 이 제목으로 코멘트를 찾는다
REVIEW_TITLE="${REVIEW_TITLE:-🔍 Claude 코드 리뷰}"
TEST_TITLE="${TEST_TITLE:-🧪 Claude 테스트}"
TEST_FAILED_TEXT="❌ 실패"
TEST_FAILED_TITLE="${TEST_TITLE} — ${TEST_FAILED_TEXT}"

start_workflow() {
  local workflow_file="$1"
  shift
  node "$SHARED_DIR/print-workflow-request.js" "${WORKFLOW_REF:-$CLAUDE_DEFAULT_BRANCH}" "$@" \
    | call_github_api POST "actions/workflows/${workflow_file}/dispatches" --data-binary @- >/dev/null
}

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
  else
    NEXT_ROLE_ERROR="일꾼이 리뷰를 시작하지 못해 멈췄어요."
    NEXT_ROLE_ERROR_WHY="리뷰어(${REVIEW_WORKFLOW})를 띄우지 못했어요."
    start_workflow "$REVIEW_WORKFLOW" "pr_number=${pr_number}"
  fi
}

# github.token 으로 올린 push 와 연 PR 은 claude-eval 의 pull_request 를 띄우지 않는다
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

# 사람이 올린 PR 에는 pull_request 이벤트로 테스터와 리뷰어가 함께 뜬다. 그때 리뷰어는 물러난다
is_tester_first() {
  if [ "$CLAUDE_EVENT_NAME" != "pull_request" ]; then
    return 1
  fi
  has_tester
}

ask_worker_to_fix() {
  local rounds_so_far="$1" fix_request_file="$2" message_at_max_rounds="$3" message_if_start_fails="$4" ask="$5" last_reason="$6"
  local ask_to_start_again="일꾼이 다시 시작하도록 이 PR 의 이슈에 「다시 해 주세요」라고 코멘트를 남겨 주세요."
  local why="일꾼이 여러 번 고쳤지만 아직 풀리지 않았어요. 남은 문제는 바로 위 결과에 있어요."
  if [ -n "$last_reason" ]; then
    why="일꾼이 여러 번 고쳤지만 아직 풀리지 않았어요. 마지막 결과: ${last_reason}"
  fi
  if [ -z "$rounds_so_far" ]; then
    tell_pr_and_stop "$message_if_start_fails" "PR 의 코멘트를 읽지 못해 지금까지 몇 번 고쳤는지 알 수 없어요." "$ask_to_start_again"
  fi
  if [ "$rounds_so_far" -ge "$(get_max_rounds)" ]; then
    stop_pr "$PR_NUMBER" "$message_at_max_rounds" "$why" "$ask"
    return 0
  fi

  if ! start_workflow "$WORK_WORKFLOW" "node=fix" "prompt=$(cat "$fix_request_file")" "branch=${SOURCE_BRANCH}" \
    "context_type=pr" "context_number=${PR_NUMBER}"; then
    tell_pr_and_stop "$message_if_start_fails" "일꾼(${WORK_WORKFLOW})을 띄우지 못했어요." "$ask_to_start_again"
  fi
  set_step_label "$PR_NUMBER" claude-fixing
  echo "재작업 트리거됨 (앞선 ${rounds_so_far}회)"
}

# 대시보드 검사와 같은 조건이다. 숫자가 아닌 값으로 [ -ge ] 가 실패하면 재작업이 끝없이 돈다
get_max_rounds() {
  case "$CLAUDE_MAX_ROUNDS" in
    '' | *[!0-9]* | 0*) echo 3 ;;
    *) echo "$CLAUDE_MAX_ROUNDS" ;;
  esac
}

# 예: 「 (2/3)」. 앞선 회차를 세지 못했으면 틀린 회차를 적지 않고 비운다
get_round_text() {
  local rounds_so_far="$1"
  if [ -n "$rounds_so_far" ]; then
    printf ' (%s/%s)' "$((rounds_so_far + 1))" "$(get_max_rounds)"
  fi
}

count_comments_with_title() {
  local pr_number="$1" title="$2"
  if ! read_pr_comments "$pr_number"; then
    return 1
  fi
  node "$SHARED_DIR/count-comments.js" "$title"
}

print_earlier_fix_requests() {
  local pr_number="$1"
  if ! read_pr_comments "$pr_number"; then
    return 0
  fi
  node "$SHARED_DIR/print-earlier-fix-requests.js" "$REVIEW_TITLE" "$TEST_FAILED_TITLE"
}

read_pr_comments() {
  local pr_number="$1" page=1 comments_in_page
  echo '[]' > /tmp/pr-comments.json
  while true; do
    if ! call_github_api GET "issues/${pr_number}/comments?per_page=100&page=${page}" > /tmp/pr-comments-page.json; then
      return 1
    fi
    if ! comments_in_page=$(node "$SHARED_DIR/add-comments-page.js"); then
      return 1
    fi
    if [ "$comments_in_page" -lt 100 ]; then
      return 0
    fi
    page=$((page + 1))
  done
}
