# Claude 가 받은 지시문과 지금 하는 일을 이슈나 PR 의 코멘트로 보여 준다

ACTIVITY_INTERVAL_SECONDS="${ACTIVITY_INTERVAL_SECONDS:-10}"
ACTIVITY_LINES=40

write_prompt_comment() {
  local issue_or_pr_number="$1" role_name="$2" prompt_file="$3"
  if [ -z "$issue_or_pr_number" ]; then
    return 0
  fi
  {
    printf '🧭 %s 프롬프트예요.\n\n<details><summary>프롬프트 보기</summary>\n\n````text\n' "$role_name"
    cat "$prompt_file"
    printf '\n````\n\n</details>\n'
  } > /tmp/prompt-note.md
  if ! write_comment "$issue_or_pr_number" /tmp/prompt-note.md; then
    echo "⚠ 프롬프트 코멘트를 남기지 못했어요 — 작업은 계속"
  fi
}

# 활동 코멘트를 하나 만들고, finish_activity_comment 를 부를 때까지 뒤에서 고쳐 쓴다
start_activity_comment() {
  local issue_or_pr_number="$1"
  ACTIVITY_ROLE_NAME="$2"
  ACTIVITY_COMMENT_ID=""
  rm -f /tmp/activity-finished
  : > /tmp/claude-activity.txt
  if [ -z "$issue_or_pr_number" ]; then
    return 0
  fi
  write_activity_note
  ACTIVITY_COMMENT_ID=$(print_comment_json /tmp/activity-note.md \
    | github_api POST "issues/${issue_or_pr_number}/comments" --data-binary @- \
    | node -e 'process.stdout.write(String(JSON.parse(require("fs").readFileSync(0, "utf8")).id))' 2>/dev/null)
  if [ -z "$ACTIVITY_COMMENT_ID" ]; then
    echo "⚠ 활동 코멘트를 남기지 못했어요 — 작업은 계속"
    return 0
  fi
  update_activity_comment_until_finished &
  ACTIVITY_PROCESS=$!
}

# Claude 의 stream-json 출력을 받아, 한 일을 한 줄씩 잡 로그와 /tmp/claude-activity.txt 에 남긴다
# /tmp/claude-log.jsonl 은 이번 실행만(한도, 결과 판정용), /tmp/claude-log-all.jsonl 은 잡의 모든 실행을 이어 쌓는다(save-run-log 용)
show_claude_activity() {
  tee /tmp/claude-log.jsonl \
    | tee -a /tmp/claude-log-all.jsonl \
    | node "$SHARED_DIR/claude-log.js" \
    | tee -a /tmp/claude-activity.txt
}

update_activity_comment_until_finished() {
  local shown_line_count=0 line_count waited_seconds=0
  until [ -f /tmp/activity-finished ]; do
    # 프로그램이 중간에 멈추면 finish_activity_comment 가 불리지 않는다
    if ! kill -0 $$ 2>/dev/null; then
      break
    fi
    sleep 1
    waited_seconds=$((waited_seconds + 1))
    if [ "$waited_seconds" -lt "$ACTIVITY_INTERVAL_SECONDS" ]; then
      continue
    fi
    waited_seconds=0
    line_count=$(wc -l < /tmp/claude-activity.txt)
    if [ "$line_count" = "$shown_line_count" ]; then
      continue
    fi
    shown_line_count="$line_count"
    update_activity_comment
  done
  update_activity_comment
}

update_activity_comment() {
  write_activity_note
  print_comment_json /tmp/activity-note.md \
    | github_api PATCH "issues/comments/${ACTIVITY_COMMENT_ID}" --data-binary @- >/dev/null
}

write_activity_note() {
  {
    printf '📡 %s 활동이에요. 도는 동안 %s초마다 바뀌어요. 마지막 %s줄:\n\n````text\n' \
      "$ACTIVITY_ROLE_NAME" "$ACTIVITY_INTERVAL_SECONDS" "$ACTIVITY_LINES"
    tail -n "$ACTIVITY_LINES" /tmp/claude-activity.txt
    printf '````\n'
    # 대시보드가 이 코멘트를 실행과 짝짓고, 창이 밀려도 새 줄만 더하게 하는 숨은 표시
    if [ -n "$GITHUB_RUN_ID" ]; then
      printf '<!-- claude-run:%s lines:%s -->\n' "$GITHUB_RUN_ID" "$(wc -l < /tmp/claude-activity.txt | tr -d ' ')"
    fi
  } > /tmp/activity-note.md
}

finish_activity_comment() {
  touch /tmp/activity-finished
  if [ -n "$ACTIVITY_COMMENT_ID" ]; then
    wait "$ACTIVITY_PROCESS"
  fi
}
