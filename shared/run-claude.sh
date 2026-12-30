# Claude 를 돌린다. 넘기는 설정, 쓸 수 있는 도구, 사용량 한도에 걸렸을 때

# claude -p 를 도는 꼴 하나. 역할마다 다른 권한 인자(--permission-mode, --allowedTools, --disallowedTools)는
# 부르는 쪽이 그대로 넘긴다. stdin 은 claude 로 이어진다(테스터와 리뷰어는 diff 를 stdin 으로 준다)
# 리눅스는 인자 하나를 128KB 까지만 받으므로, 길어질 수 있는 지시문은 인자를 비우고 stdin 으로 준다
run_claude_cli() {
  local prompt="$1"
  shift
  # shellcheck disable=SC2046
  claude -p "$prompt" $(claude_options) "$@" --output-format stream-json --verbose \
    | show_claude_activity
}

claude_options() {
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
  options="$options --append-system-prompt-file $(join_skill_files "$AGENT_SKILLS,$REQUEST_SKILLS,$REQUIRED_SKILLS")"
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

# 읽기만 하는 실행(일꾼의 계획, 리뷰어)이 막을 도구
READ_ONLY_BLOCKED_TOOLS="Agent,Bash,Edit,Write,MultiEdit,NotebookEdit"

# 고치는 역할(일꾼, 테스터, 대화로 작업)이 막을 도구. CLAUDE_SUBAGENTS: "on" 이면 서브 에이전트(Agent)를 열어 둔다
blocked_tools() {
  if [ "$CLAUDE_SUBAGENTS" = "on" ]; then
    echo "NotebookEdit"
  else
    echo "Agent"
  fi
}

# 설정한 검사 명령을 묻지 않고 돌리게 한다. 앞에 쉼표를 붙여 allowedTools 끝에 잇는다
test_command_tools() {
  if [ -z "$CLAUDE_TEST_COMMAND" ]; then
    return 0
  fi
  node "$SHARED_DIR/print-test-command-tools.js" "$CLAUDE_TEST_COMMAND"
}

# .mcp.json 에 적은 서버의 도구를 묻지 않고 쓰게 한다. 앞에 쉼표를 붙여 allowedTools 끝에 잇는다
mcp_allowed_tools() {
  local mcp_config="${MCP_CONFIG:-.mcp.json}"
  if [ ! -f "$mcp_config" ]; then
    return 0
  fi
  node "$SHARED_DIR/print-mcp-tools.js" "$mcp_config"
}

# 역할 파일은 작업 저장소의 .claude/agents 에 사람이 적어 둔 역할 설명이다. 설정하지 않았으면 없어도 된다
role_file_is_missing() {
  if [ -z "$AGENT_ROLE" ]; then
    return 1
  fi
  if [ -f ".claude/agents/${AGENT_ROLE}.md" ]; then
    return 1
  fi
  return 0
}

stop_if_role_file_is_missing() {
  if role_file_is_missing; then
    stop_with_message "역할 파일 없음: .claude/agents/${AGENT_ROLE}.md"
  fi
}

LIMIT_LABEL=claude-limit

# Claude 가 사용량 한도로 멈췄으면 이 실행을 다시 돌릴 시각을 남기고 조용히 끝낸다.
# 착수의 watch 가 그 시각이 지나면 이 실행을 다시 돌린다(actions/runs/<id>/rerun)
stop_if_usage_limit() {
  local issue_or_pr_number="$1" reset_epoch reset_text
  reset_epoch=$(node "$SHARED_DIR/claude-limit.js")
  if [ -z "$reset_epoch" ]; then
    return 0
  fi
  reset_text=$(TZ="${CLAUDE_TIME_ZONE:-Asia/Seoul}" date -d "@${reset_epoch}" '+%m/%d %H:%M')
  echo "사용량 한도 — ${reset_text} 뒤 다시 돌아요" >&2
  write_summary "⏸ 사용량 한도 — ${reset_text} 뒤 다시 돌아요"
  if [ -z "$issue_or_pr_number" ] || [ -z "$GITHUB_RUN_ID" ]; then
    exit 1
  fi
  # watch 가 숨은 표시에서 다시 돌릴 시각과 실행 번호를 읽는다
  printf '⏸ 사용량 한도에 걸려 멈췄어요. %s 뒤 이 실행을 다시 돌려요.\n<!-- claude-resume at=%s run=%s -->\n' \
    "$reset_text" "$reset_epoch" "$GITHUB_RUN_ID" > /tmp/limit-comment.md
  write_comment "$issue_or_pr_number" /tmp/limit-comment.md
  github_api POST "issues/${issue_or_pr_number}/labels" --data "{\"labels\":[\"${LIMIT_LABEL}\"]}" >/dev/null
  exit 0
}
