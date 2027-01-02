call_github_api() {
  local method="$1" path="$2"
  shift 2
  curl -s --fail-with-body --request "$method" \
    --header "Authorization: Bearer $GITHUB_TOKEN" --header "Accept: application/vnd.github+json" \
    "${GITHUB_API_URL}/repos/${GITHUB_REPOSITORY}/${path}" "$@"
}

print_comment_json() {
  local text_file="$1"
  node "$SHARED_DIR/print-comment-json.js" "$text_file"
}

write_comment() {
  local issue_or_pr_number="$1" text_file="$2"
  print_comment_json "$text_file" \
    | call_github_api POST "issues/${issue_or_pr_number}/comments" --data-binary @- >/dev/null
}

STEP_LABELS="claude-testing claude-reviewing claude-fixing claude-ci claude-passed claude-halted"

find_open_pr_number() {
  local branch="$1" repository_owner="${GITHUB_REPOSITORY%%/*}"
  call_github_api GET "pulls?head=${repository_owner}:${branch}&state=open" > /tmp/open-prs.json
  node "$SHARED_DIR/../work/pull-request.js" first-number /tmp/open-prs.json
}

# 이슈의 새 요청을 하다 멈췄을 때 부른다. 그대로 두면 그 요청이 빠진 PR 이 병합되고 이슈가 닫힌다
halt_open_pr() {
  local branch="$1" pr_number
  # 브랜치 이름이 비면 GitHub 이 저장소의 모든 PR 을 준다
  if [ -z "$branch" ]; then
    return 0
  fi
  pr_number=$(find_open_pr_number "$branch")
  if [ -n "$pr_number" ]; then
    set_step_label "$pr_number" claude-halted
  fi
}

set_step_label() {
  local pr_number="$1" new_label="$2" old_label
  for old_label in $STEP_LABELS; do
    if [ "$old_label" != "$new_label" ]; then
      call_github_api DELETE "issues/${pr_number}/labels/${old_label}" >/dev/null 2>&1
    fi
  done
  if ! call_github_api POST "issues/${pr_number}/labels" --data "{\"labels\":[\"${new_label}\"]}" >/dev/null; then
    echo "⚠ 단계 라벨을 붙이지 못했어요 — ${new_label}" >&2
  fi
}

push_branch() {
  local branch="$1" push_count=0
  until git push -q origin "HEAD:refs/heads/${branch}"; do
    push_count=$((push_count + 1))
    if [ "$push_count" -ge 3 ]; then
      return 1
    fi
    if ! git pull -q --rebase origin "$branch"; then
      git rebase --abort 2>/dev/null
    fi
  done
}

download_contract() {
  if [ -z "$CLAUDE_CONTRACT_PROJECT" ]; then
    return 0
  fi
  if ! git check-ignore -q CONTRACT.md; then
    stop_with_message "CONTRACT.md 가 .gitignore 에 없어요 — 계약 사본이 커밋될 수 있어 멈춥니다"
  fi
  if ! curl -sf --header "Authorization: Bearer $GITHUB_TOKEN" --header "Accept: application/vnd.github.raw+json" \
    --output CONTRACT.md "${GITHUB_API_URL}/repos/${CLAUDE_CONTRACT_PROJECT}/contents/CONTRACT.md"; then
    stop_with_message "계약 문서를 받지 못했어요 — ${CLAUDE_CONTRACT_PROJECT} 의 CONTRACT.md"
  fi
  echo "계약 문서를 받았어요 — ${CLAUDE_CONTRACT_PROJECT} 의 CONTRACT.md"
}
