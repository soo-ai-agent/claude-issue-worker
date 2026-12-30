stop_with_message() {
  local message="$1"
  echo "$message" >&2
  exit 2
}

stop_if_no_value() {
  local option="$1"
  if [ $# -lt 2 ]; then
    stop_with_message "값이 없어요: $option"
  fi
}

stop_if_uncommitted_changes() {
  if [ -z "$(git status --porcelain)" ]; then
    return 0
  fi
  echo "작업 트리에 커밋되지 않은 변경이 있어요 — 정리한 뒤 다시 실행해 주세요:" >&2
  git status --short >&2
  exit 2
}

tell_pr_and_stop() {
  stop_pr "$PR_NUMBER" "$1" "$2" "$3"
  exit 1
}

# 첫 줄의 ⚠️ 와 첫 낱말(일꾼, 테스트, 테스터, 리뷰, CI, 관문)은 대시보드가 역할을 가리는 표식이라 바꾸지 않는다
stop_pr() {
  local number="$1" message="$2" why="$3" what_person_should_do="$4" label="${5-claude-halted}"
  echo "$message" >&2
  {
    printf '⚠️ %s\n\n' "$message"
    if [ -n "$why" ]; then
      printf -- '- **왜**: %s\n' "$why"
    fi
    if [ -n "$what_person_should_do" ]; then
      printf -- '- **사람이 할 일**: %s\n' "$what_person_should_do"
    fi
    if [ -n "$CLAUDE_JOB_URL" ]; then
      printf -- '- 로그: %s\n' "$CLAUDE_JOB_URL"
    fi
  } > /tmp/stop-comment.md
  write_comment "$number" /tmp/stop-comment.md
  if [ -n "$label" ]; then
    set_step_label "$number" "$label"
  fi
  write_summary "⚠️ $message"
  # 실패 알림(notify-failure)이 같은 일을 두 번 알리지 않게 한다
  touch /tmp/pr-was-told
}
