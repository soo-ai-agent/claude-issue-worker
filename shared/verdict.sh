# Claude 의 보고에서 엔진이 읽는 세 줄을 꺼낸다. VERDICT(판정), REASON(까닭), ASK(사람에게 할 부탁)

# 줄 이름 앞에 붙어도 되는 마크다운 표시. 맞는 줄: VERDICT: PASSED, ## VERDICT: PASSED, > **VERDICT: PASSED
MARKS_BEFORE_LINE_NAME='^[[:space:]#>*-]*'

read_verdict() {
  local report_file="$1"
  sed -n "s/${MARKS_BEFORE_LINE_NAME}VERDICT:[[:space:]]*\([A-Z_]*\).*/\1/p" "$report_file" | head -n 1
}

# 테스터와 리뷰어가 그 판정을 내린 까닭을 한두 문장으로 적은 줄이다. 멈춤 코멘트의 「왜」에 그대로 넣는다.
# 까닭 줄이 없으면 빈 값이다
read_reason() {
  local report_file="$1"
  read_report_line REASON "$report_file"
}

# 보고에 까닭 줄이 있으면 그것을, 없으면 넘긴 문장을 낸다
reason_or() {
  local report_file="$1" sentence_without_reason="$2" reason
  reason=$(read_reason "$report_file")
  if [ -n "$reason" ]; then
    printf '%s' "$reason"
  else
    printf '%s' "$sentence_without_reason"
  fi
}

# 부탁 줄은 사람에게 바라는 것 한 문장이다. 멈춤 코멘트의 「사람이 할 일」에 그대로 넣는다.
# 「~해 주세요」로 끝나지 않으면 부탁이 아니라서, 줄이 없을 때처럼 넘긴 문장을 낸다
ask_or() {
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

# 판정, 까닭, 부탁 줄은 엔진이 읽는 줄이라 코멘트에 싣는 보고에서는 뺀다. 까닭과 부탁은 멈춤 코멘트의 「왜」와 「사람이 할 일」에 실린다
print_without_verdict_line() {
  local report_file="$1"
  sed -e "/${MARKS_BEFORE_LINE_NAME}VERDICT:[[:space:]]*[A-Z_]*[[:space:]]*\$/d" \
    -e "/${MARKS_BEFORE_LINE_NAME}REASON:/d" \
    -e "/${MARKS_BEFORE_LINE_NAME}ASK:/d" "$report_file"
}

# 보고에 판정 줄이 없으면 같은 대화를 이어 한 번만 더 묻는다: ask_verdict_again <보고 파일> <이슈/PR 번호> <받는 판정들>
# 모델이 「이제 결과를 정리해 보고해요」 같은 말로 턴을 끝내 판정이 빠지는 일이 있다.
# 다시 받은 답에 판정이 있으면 보고를 그것으로 바꾸고, 없으면 첫 보고를 그대로 둔다(사람에게 넘어간다).
# 다시 물을 때는 내장 고치는 도구를 막는다. 그래도 바뀐 파일은 뒤의 파일 검사가 잡는다
ask_verdict_again() {
  local report_file="$1" issue_or_pr_number="$2" verdicts="$3" session_id
  if [ -n "$(read_verdict "$report_file")" ]; then
    return 0
  fi
  session_id=$(last_session_id)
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

# 방금 실행한 대화의 번호를 낸다. 대화를 시작도 못 하고 죽었으면 빈 값이라, 다시 묻지 않고 다른 대화를 잇는 일도 없다
last_session_id() {
  # 찾는 글: "session_id":"3f2a-91c"
  sed -n 's/.*"session_id":"\([A-Za-z0-9_-]*\)".*/\1/p' /tmp/claude-log.jsonl | head -n 1
}
