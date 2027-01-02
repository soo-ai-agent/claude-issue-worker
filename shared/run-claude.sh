# 리눅스는 인자 하나를 128KB 까지만 받으므로, 길어질 수 있는 지시문은 stdin 으로 준다
run_claude_cli() {
  local prompt="$1"
  shift
  # shellcheck disable=SC2046
  claude -p "$prompt" $(make_claude_options) "$@" --output-format stream-json --verbose \
    | show_claude_activity
}

make_claude_options() {
  local options="" extra_folder mcp_config="${MCP_CONFIG:-.mcp.json}"
  local model="${REQUEST_MODEL:-$AGENT_MODEL}"
  for extra_folder in $CLAUDE_ADD_DIRS; do
    if [ -d "$extra_folder" ]; then
      options="$options --add-dir $extra_folder"
    fi
  done
  if [ -n "$AGENT_ROLE" ]; then
    options="$options --agent $AGENT_ROLE"
  fi
  options="$options --append-system-prompt-file $(join_skill_files "$AGENT_SKILLS,$AREA_SKILLS,$REQUEST_SKILLS,$REQUIRED_SKILLS")"
  if [ -n "$CLAUDE_MAX_TURNS" ]; then
    options="$options --max-turns $CLAUDE_MAX_TURNS"
  fi
  if [ -n "$model" ]; then
    options="$options --model $model"
  fi
  if [ -n "$REQUEST_EFFORT" ]; then
    options="$options --effort $REQUEST_EFFORT"
  fi
  if [ -f "$mcp_config" ]; then
    options="$options --mcp-config $mcp_config"
  fi
  echo "$options"
}

COMMIT_TOOLS="Bash(git add:*),Bash(git commit:*),Bash(git status:*),Bash(git diff:*)"
INSTALL_AND_BUILD_TOOLS="Bash(python3 -m venv:*),Bash(.venv/bin/pip:*),Bash(.venv/bin/python:*)"
INSTALL_AND_BUILD_TOOLS="$INSTALL_AND_BUILD_TOOLS,Bash(npm ci:*),Bash(npm install:*),Bash(npm run build:*),Bash(npx tsc:*)"
INSTALL_AND_BUILD_TOOLS="$INSTALL_AND_BUILD_TOOLS,Bash(npx playwright install:*)"
READ_ONLY_BLOCKED_TOOLS="Agent,Bash,Edit,Write,MultiEdit,NotebookEdit"

list_blocked_tools() {
  if [ "$CLAUDE_SUBAGENTS" = "on" ]; then
    echo "NotebookEdit"
  else
    echo "Agent"
  fi
}

list_test_command_tools() {
  if [ -z "$CLAUDE_TEST_COMMAND" ]; then
    return 0
  fi
  node "$SHARED_DIR/print-test-command-tools.ts" "$CLAUDE_TEST_COMMAND"
}

list_mcp_tools() {
  local mcp_config="${MCP_CONFIG:-.mcp.json}"
  if [ ! -f "$mcp_config" ]; then
    return 0
  fi
  jq -j '.mcpServers // {} | keys_unsorted[] | ",mcp__\(.)"' "$mcp_config"
}

is_role_file_missing() {
  if [ -z "$AGENT_ROLE" ]; then
    return 1
  fi
  if [ -f ".claude/agents/${AGENT_ROLE}.md" ]; then
    return 1
  fi
  return 0
}

stop_if_role_file_is_missing() {
  if is_role_file_missing; then
    stop_with_message "역할 파일 없음: .claude/agents/${AGENT_ROLE}.md"
  fi
}

LIMIT_LABEL=claude-limit

stop_if_usage_limit() {
  local issue_or_pr_number="$1" reset_epoch reset_text
  reset_epoch=$(node "$SHARED_DIR/claude-limit.ts")
  if [ -z "$reset_epoch" ]; then
    return 0
  fi
  reset_text=$(make_reset_text "$reset_epoch")
  echo "사용량 한도 — ${reset_text} 뒤 다시 돌아요" >&2
  write_summary "⏸ 사용량 한도 — ${reset_text} 뒤 다시 돌아요"
  if [ -z "$issue_or_pr_number" ] || [ -z "$GITHUB_RUN_ID" ]; then
    exit 1
  fi
  # watch 가 이 숨은 표시에서 다시 돌릴 시각과 실행 번호를 읽는다
  printf '⏸ 사용량 한도에 걸려 멈췄어요. %s 뒤 이 실행을 다시 돌려요.\n<!-- claude-resume at=%s run=%s -->\n' \
    "$reset_text" "$reset_epoch" "$GITHUB_RUN_ID" > /tmp/limit-comment.md
  write_comment "$issue_or_pr_number" /tmp/limit-comment.md
  call_github_api POST "issues/${issue_or_pr_number}/labels" --data "{\"labels\":[\"${LIMIT_LABEL}\"]}" >/dev/null
  exit 0
}

make_reset_text() {
  local reset_epoch="$1"
  TZ="${CLAUDE_TIME_ZONE:-Asia/Seoul}" date -d "@${reset_epoch}" '+%m/%d %H:%M'
}
