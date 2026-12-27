# 일을 더 할 수 없을 때 사람에게 알리고 멈춘다

# 아직 알릴 이슈나 PR 이 없을 때 쓴다. 까닭은 실행 로그에만 남는다
stop_with_message() {
  local message="$1"
  echo "$message" >&2
  exit 2
}

stop_if_uncommitted_changes() {
  if [ -z "$(git status --porcelain)" ]; then
    return 0
  fi
  echo "작업 트리에 커밋되지 않은 변경이 있어요 — 정리한 뒤 다시 실행해 주세요:" >&2
  git status --short >&2
  exit 2
}

# PR 에 멈춤 코멘트와 멈춤 라벨을 남기고 실행을 끝낸다. 쓰기: tell_pr_and_stop <무슨 일> [왜] [사람이 할 일]
tell_pr_and_stop() {
  halt_pr "$PR_NUMBER" "$1" "$2" "$3"
  exit 1
}

# PR(일꾼이 이슈에서 멈출 때는 이슈)에 ⚠️ 코멘트를 남기고 멈춤 라벨을 붙인다. exit 은 부르는 쪽이 정한다.
# 쓰기: halt_pr <번호> <무슨 일> [왜] [사람이 할 일] [라벨, 빈 값이면 안 붙임]
#
# 코멘트는 코드를 모르는 사람이 읽는다. 무슨 일 / 왜 / 사람이 할 일 순서로, 한 문장씩 쉬운 말로 쓴다.
# 「사람이 할 일」에는 부탁 하나를 「~해 주세요」로 끝나는 한 문장으로 적는다. 무엇을 할지 대상(파일, 검사, 설정 이름)을 문장 안에 넣는다.
# 「왜」에는 구체적인 까닭을 그 자리에 적는다(검사 이름, 파일 이름, 역할이 적은 까닭). 「위 결과에 있어요」처럼 다른 곳을 가리키지 않는다.
# 첫 줄의 ⚠️ 와 첫 낱말(일꾼, 테스트, 테스터, 리뷰, CI, 관문)은 대시보드가 역할을 가리는 표식이라 바꾸지 않는다.
halt_pr() {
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
