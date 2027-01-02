start_turn() {
  save_turn running "" ""
  trap save_stopped_turn INT TERM
}

# 다른 실행과 동시에 고치면 409 가 난다
save_turn() {
  local state="$1" reply="$2" activity="$3" attempt
  for attempt in 1 2 3; do
    read_thread_file
    if node "$WORKSPACE_DIR/thread.ts" put /tmp/thread-file.json "$state" "$reply" "$activity" \
      | call_github_api PUT "contents/${THREAD_PATH}" --data-binary @- >/dev/null; then
      return 0
    fi
    sleep "$attempt"
  done
  echo "⚠ 대화 기록을 남기지 못했어요 — ${THREAD_PATH}" >&2
}

# GitHub 는 1MB 를 넘는 파일의 content 를 비워 보내므로, 같은 모양으로 오는 blob 으로 다시 읽는다
read_thread_file() {
  local large_file_sha
  download_or_empty "contents/${THREAD_PATH}?ref=${LOG_BRANCH}" /tmp/thread-file.json
  large_file_sha=$(node "$WORKSPACE_DIR/thread.ts" large-file-sha /tmp/thread-file.json)
  if [ -n "$large_file_sha" ]; then
    download_or_empty "git/blobs/${large_file_sha}" /tmp/thread-file.json
  fi
}

download_or_empty() {
  local path="$1" file="$2"
  if ! call_github_api GET "$path" > "$file"; then
    : > "$file"
  fi
}

# 취소된 실행은 러너가 곧 강제로 끄므로 짧게 끝내야 한다
save_stopped_turn() {
  touch /tmp/workspace-finished
  save_turn failed "⏹ 실행이 중간에 멈췄어요." "$(read_last_activity)"
  exit 1
}

read_last_activity() {
  tail -n "$ACTIVITY_LINES" /tmp/claude-activity.txt 2>/dev/null
}

finish_turn() {
  if [ "$TURN_STATE" = "done" ]; then
    say_did "대화로 이슈 초안을 다듬었어요."
  else
    say_did "이슈 초안 대화를 끝내지 못했어요."
  fi
  save_turn "$TURN_STATE" "$(cat /tmp/claude-out.txt)" "$(read_last_activity)"
}
