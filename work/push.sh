push_and_open_pr() {
  if [ "$(git rev-parse HEAD)" = "$START_COMMIT" ] && ! has_unchecked_commits; then
    say_nothing_changed
    stop_if_fix_changed_nothing
    return 0
  fi

  local settings_files test_files
  settings_files=$(list_changed_settings_files "$START_COMMIT")
  if [ -n "$settings_files" ]; then
    cancel_push_of_settings "$(join_lines "$settings_files")"
    return 0
  fi
  test_files=$(list_changed_tester_files)
  if [ -n "$test_files" ]; then
    cancel_push_of_tests "$(join_lines "$test_files")"
    return 0
  fi

  if ! push_branch "$BRANCH"; then
    cancel_push_after_failure
    return 0
  fi
  open_or_update_pr
  if [ -z "$PR_NUMBER" ]; then
    echo "⚠ PR 을 만들지 못했어요 — 리뷰를 띄우지 않아요" >&2
    say_did "$(make_changed_did) 올렸지만 PR 은 열지 못했어요."
    return 0
  fi
  say_did "$(make_changed_did) ${PR_DID}"
  write_summary "### 일꾼 (${NODE}) · PR #${PR_NUMBER}"
  start_next_role
}

# 이번에 바꾼 것이 없어도, 앞선 실행이 올리기만 하고 테스터에게 넘기지 못한 커밋이 있을 수 있다
has_unchecked_commits() {
  if [ "$CLAUDE_EXIT_CODE" != "0" ] || ! is_different_from_base; then
    return 1
  fi
  # 한도로 쉬었다가 watch 가 다시 돌린 실행이다
  if [ "${GITHUB_RUN_ATTEMPT:-1}" -gt 1 ]; then
    return 0
  fi
  # 기준 브랜치를 들인 것만으로 실패가 풀릴 수 있다
  if [ "$CLAUDE_CONTEXT_TYPE" = "pr" ]; then
    [ "$(git rev-parse HEAD)" != "$(git rev-parse "origin/$BRANCH")" ]
    return
  fi
  if [ -z "$(find_open_pr_number "$BRANCH")" ]; then
    return 0
  fi
  grep -qE '"claude-(halted|fixing)"' /tmp/open-prs.json
}

is_different_from_base() {
  git diff --quiet "origin/${BASE_BRANCH}" HEAD 2>/dev/null
  [ $? -eq 1 ]
}

say_nothing_changed() {
  if [ "$CLAUDE_EXIT_CODE" != "0" ]; then
    echo "실패로 끝나 변경 없음 (엔진 종료코드 ${CLAUDE_EXIT_CODE})"
    say_did "일을 끝내지 못했고 바꾼 것도 없어요."
  else
    echo "변경 없음 — 리뷰/분석만 수행"
    say_did "살펴봤지만 코드는 바꾸지 않았어요."
  fi
}

# 바꾼 것이 없으면 다음 역할을 띄우지 않는다. 그대로 두면 PR 이 claude-fixing 으로 남고 아무도 이어받지 않는다
stop_if_fix_changed_nothing() {
  if [ "$CLAUDE_CONTEXT_TYPE" != "pr" ] || [ "$CLAUDE_EXIT_CODE" != "0" ]; then
    return 0
  fi
  stop_pr "$CLAUDE_CONTEXT_NUMBER" "일꾼이 지적을 보고 코드를 바꾸지 않아 멈췄어요." \
    "일꾼이 고칠 것이 없다고 봤거나, 일꾼이 고칠 수 없는 파일의 문제예요. 까닭은 바로 아래 결과 보고에 있어요." \
    "결과 보고를 읽고, 그대로 두려면 이 PR 을 병합하고 더 고치려면 어떻게 고칠지 이슈에 코멘트로 알려 주세요."
}

cancel_push_of_settings() {
  local files="$1"
  cancel_push "일꾼이 고치면 안 되는 파일을 고쳐서 올리지 않았어요." \
    "설정 파일을 고쳤어요: ${files}" \
    "설정 파일(${files})을 직접 고칠지, 다른 방법으로 할지 이슈에 코멘트로 알려 주세요."
}

cancel_push_of_tests() {
  local files="$1"
  cancel_push "일꾼이 고치면 안 되는 파일을 고쳐서 올리지 않았어요." \
    "테스트 파일(${CLAUDE_TEST_PATHS})을 고쳤어요: ${files}. 테스트는 테스터가 써요." \
    "테스트 파일(${files})을 직접 고칠지, 다른 방법으로 할지 이슈에 코멘트로 알려 주세요."
}

cancel_push_after_failure() {
  cancel_push "일꾼이 고친 코드가 작업 브랜치에 올라가지 않아 멈췄어요." \
    "작업 브랜치(${BRANCH})에 세 번 push 했지만 모두 실패했어요." \
    "일꾼이 다시 시작하도록 이슈에 「다시 해 주세요」라고 코멘트를 남겨 주세요."
}

cancel_push() {
  local message="$1" why="$2" what_person_should_do="$3" label=""
  if [ "$CLAUDE_CONTEXT_TYPE" = "pr" ]; then
    label=claude-halted
  else
    halt_open_pr "$BRANCH"
  fi
  stop_pr "$CLAUDE_CONTEXT_NUMBER" "$message" "$why" "$what_person_should_do" "$label"
  say_did "$message"
  CLAUDE_EXIT_CODE=1
}

open_or_update_pr() {
  PR_NUMBER=$(find_open_pr_number "$BRANCH")
  if [ -n "$PR_NUMBER" ]; then
    PR_DID="PR #${PR_NUMBER} 에 올렸어요."
    if [ "$CLAUDE_CONTEXT_TYPE" = "issue" ]; then
      update_pr_body
    fi
    return 0
  fi

  PR_NUMBER=$(create_pr)
  if [ -n "$PR_NUMBER" ]; then
    PR_DID="PR #${PR_NUMBER} 을 열었어요."
    echo "PR #${PR_NUMBER} 생성됨 (${BRANCH} → ${BASE_BRANCH})"
  fi
}

# 본문의 명세에 새 요청이 없으면 리뷰어가 요청대로 고친 것을 「명세에 없는 변경」으로 지적한다
update_pr_body() {
  write_pr_body
  if ! print_body_json /tmp/pr-body.md | call_github_api PATCH "pulls/${PR_NUMBER}" --data-binary @- > /dev/null; then
    echo "⚠ PR #${PR_NUMBER} 본문을 새 명세로 고치지 못했어요 — 작업은 계속" >&2
  fi
}

create_pr() {
  write_pr_body
  jq -cn --arg title "$(make_pr_title)" --arg head "$BRANCH" --arg base "$BASE_BRANCH" --rawfile body /tmp/pr-body.md \
    '{$title, $head, $base, $body}' > /tmp/new-pr.json
  if ! call_github_api POST pulls --data-binary @- < /tmp/new-pr.json > /tmp/created-pr.json; then
    cat /tmp/created-pr.json >&2
    return 1
  fi
  jq .number /tmp/created-pr.json
}

write_pr_body() {
  {
    if [ -n "$ISSUE_NUMBER" ]; then
      printf 'Closes #%s\n\n' "$ISSUE_NUMBER"
    fi
    printf 'Claude 코딩 에이전트가 생성한 PR 이에요. 머지는 사람이 결정해요.\n\n'
    printf '## 명세\n\n%s\n\n' "$TASK_TEXT"
    if [ -f /tmp/claude-spec.md ]; then
      printf '### 일꾼이 보완한 명세\n\n%s\n\n' "$(cat /tmp/claude-spec.md)"
    fi
    printf '## 결과 보고\n\n%s\n' "$REPORT"
  } > /tmp/pr-body.md
}

# 예: 「# 로그인 고치기」 → 「로그인 고치기」
make_pr_title() {
  local title
  title=$(printf '%s' "$TASK_TEXT" | head -n 1 | sed 's/^#* *//')
  # bash 는 언어 설정에 따라 글자 수를 다르게 세므로 node 로 자른다
  title=$(node -e 'process.stdout.write(process.argv[1].slice(0, 120))' "$title")
  printf '%s' "${TASK_TAG}${title:-Claude 자동 변경}"
}

make_changed_did() {
  local files commits what="파일"
  if [ "$(git rev-parse HEAD)" = "$START_COMMIT" ]; then
    printf '새로 고친 것은 없어 앞선 커밋을 다시 확인받아요.'
    return 0
  fi
  files=$(git diff --name-only "$START_COMMIT" HEAD | wc -l)
  commits=$(git rev-list --count "${START_COMMIT}..HEAD")
  if [ "$NODE" = "fix" ]; then
    what="지적받은 곳을 포함해 파일"
  fi
  printf '%s %d개를 고쳐 커밋 %d개를 만들었어요.' "$what" "$files" "$commits"
}

start_next_role() {
  if ! start_next_role_after_work "$PR_NUMBER"; then
    stop_pr "$PR_NUMBER" "$NEXT_ROLE_ERROR" "$NEXT_ROLE_ERROR_WHY" \
      "대시보드의 이 이슈 화면에서 「테스트와 리뷰 다시 돌리기」를 눌러 주세요."
    CLAUDE_EXIT_CODE=1
  fi
}
