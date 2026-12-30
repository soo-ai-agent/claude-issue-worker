# 맞는 줄: VERDICT: PASSED, ## VERDICT: PASSED, > **VERDICT: PASSED
MARKS_BEFORE_LINE_NAME='^[[:space:]#>*-]*'

read_verdict() {
  local report_file="$1"
  sed -n "s/${MARKS_BEFORE_LINE_NAME}VERDICT:[[:space:]]*\([A-Z_]*\).*/\1/p" "$report_file" | head -n 1
}

read_reason() {
  local report_file="$1"
  read_report_line REASON "$report_file"
}

get_reason_or() {
  local report_file="$1" sentence_without_reason="$2" reason
  reason=$(read_reason "$report_file")
  if [ -n "$reason" ]; then
    printf '%s' "$reason"
  else
    printf '%s' "$sentence_without_reason"
  fi
}

get_ask_or() {
  local report_file="$1" sentence_without_ask="$2" ask
  ask=$(read_report_line ASK "$report_file")
  case "$ask" in
    *주세요 | *주세요.) printf '%s' "$ask" ;;
    *) printf '%s' "$sentence_without_ask" ;;
  esac
}

read_report_line() {
  local name="$1" report_file="$2"
  node "$SHARED_DIR/read-report-line.js" "$name" "$report_file"
}

print_without_verdict_line() {
  local report_file="$1"
  sed -e "/${MARKS_BEFORE_LINE_NAME}VERDICT:[[:space:]]*[A-Z_]*[[:space:]]*\$/d" \
    -e "/${MARKS_BEFORE_LINE_NAME}REASON:/d" \
    -e "/${MARKS_BEFORE_LINE_NAME}ASK:/d" "$report_file"
}

# 모델이 「이제 결과를 정리해 보고해요」 같은 말로 턴을 끝내 판정이 빠지는 일이 있다
ask_verdict_again() {
  local report_file="$1" issue_or_pr_number="$2" verdicts="$3" session_id
  if [ -n "$(read_verdict "$report_file")" ]; then
    return 0
  fi
  session_id=$(read_last_session_id)
  if [ -z "$session_id" ]; then
    return 0
  fi
  echo "보고에 판정 줄이 없어요 — 한 번 더 물어요"
  run_claude_cli "방금 한 작업의 최종 결과 보고를 지금 써라. 더 조사하거나 고치지 마라.
첫 줄은 반드시 ${verdicts} 중 하나다. 그 아래는 앞에서 받은 지시의 보고 형식을 그대로 따른다." \
    --resume "$session_id" --disallowedTools "$READ_ONLY_BLOCKED_TOOLS" < /dev/null || true
  stop_if_usage_limit "$issue_or_pr_number"
  node "$SHARED_DIR/claude-result.js" > /tmp/verdict-again.md
  if [ -n "$(read_verdict /tmp/verdict-again.md)" ]; then
    cp /tmp/verdict-again.md "$report_file"
  else
    echo "⚠ 다시 물어도 판정 줄이 없어요 — 사람에게 넘깁니다" >&2
  fi
}

read_last_session_id() {
  # 찾는 글: "session_id":"3f2a-91c"
  sed -n 's/.*"session_id":"\([A-Za-z0-9_-]*\)".*/\1/p' /tmp/claude-log.jsonl | head -n 1
}
