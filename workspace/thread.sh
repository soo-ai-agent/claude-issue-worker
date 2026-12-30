start_turn() {
  START_COMMIT=$(git rev-parse HEAD)
  PUSHED=""
  save_turn running "" ""
  trap save_stopped_turn INT TERM
}

# 다른 실행과 동시에 고치면 409 가 난다
save_turn() {
  local state="$1" reply="$2" activity="$3" attempt
  for attempt in 1 2 3; do
    read_thread_file
    if node "$WORKSPACE_DIR/thread.js" put /tmp/thread-file.json "$state" "$reply" "$activity" "$(list_commits)" \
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
  large_file_sha=$(node "$WORKSPACE_DIR/thread.js" large-file-sha /tmp/thread-file.json)
  if [ -n "$large_file_sha" ]; then
    download_or_empty "git/blobs/${large_file_sha}" /tmp/thread-file.json
  fi
}

download_or_empty() {
  local path="$1" file="$2"
  if ! call_github_api GET "$path" > "$file" 2>/dev/null; then
    : > "$file"
  fi
}

list_commits() {
  if [ -z "$START_COMMIT" ] || [ "$(git rev-parse HEAD)" = "$START_COMMIT" ]; then
    return 0
  fi
  git log --format='%H %s' "${START_COMMIT}..HEAD"
}

# 취소된 실행은 러너가 곧 강제로 끄므로 짧게 끝내야 한다
save_stopped_turn() {
  touch /tmp/workspace-finished
  # push 전에 멈춘 차례의 커밋은 원격에 없으므로 기록에 싣지 않는다
  if [ -z "$PUSHED" ]; then
    START_COMMIT=""
  fi
  save_turn failed "⏹ 실행이 중간에 멈췄어요." "$(read_last_activity)"
  exit 1
}

read_last_activity() {
  tail -n "$ACTIVITY_LINES" /tmp/claude-activity.txt 2>/dev/null
}

finish_turn() {
  local did="$1"
  say_did "$did"
  # 끝난 차례에는 늘 기록이 있게 마지막 save_turn 보다 먼저 올린다
  save_full_log
  save_turn "$TURN_STATE" "$(cat /tmp/claude-out.txt)" "$(read_last_activity)"
}

# 다른 작업 공간과 동시에 쓰면 409 가 난다
save_full_log() {
  local log_path="contents/logs/${CLAUDE_WORKSPACE}/${CLAUDE_THREAD}/${RUN_ID}.jsonl" attempt
  # 비밀 값을 가리지 못하면 올리지 않는다
  if ! node "$SHARED_DIR/scrub-secrets.js" < /tmp/claude-log.jsonl > /tmp/claude-log-scrubbed.jsonl; then
    echo "⚠ 전체 기록을 남기지 못했어요 — 비밀 값을 가리지 못했어요" >&2
    return 0
  fi
  for attempt in 1 2 3; do
    download_or_empty "${log_path}?ref=${LOG_BRANCH}" /tmp/log-file.json
    if node "$WORKSPACE_DIR/thread.js" log /tmp/claude-log-scrubbed.jsonl /tmp/log-file.json \
      | call_github_api PUT "$log_path" --data-binary @- >/dev/null; then
      return 0
    fi
    sleep "$attempt"
  done
  echo "⚠ 전체 기록을 남기지 못했어요" >&2
}
