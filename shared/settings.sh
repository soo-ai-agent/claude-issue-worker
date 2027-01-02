check_env() {
  local name
  for name in "$@"; do
    if ! printenv "$name" >/dev/null; then
      stop_with_message "환경변수 없음: $name"
    fi
  done
}

read_settings() {
  local settings_script=/tmp/agent-settings.sh
  # shellcheck disable=SC2086
  if ! python3 "$SHARED_DIR/read-settings.py" ${SETTINGS_FILES:-$(list_settings_files)} > "$settings_script"; then
    stop_with_message "설정 파일을 읽지 못했어요 — YAML 문법과 PyYAML 설치를 확인하세요"
  fi
  . "$settings_script"
  export_mcp_env
  fetch_shared_skills
}

list_settings_files() {
  if [ -n "$CLAUDE_SETTINGS" ]; then
    echo "$CLAUDE_SETTINGS"
  else
    echo .github/claude.yml
  fi
}

# PR 이 제 테스트 명령이나 리뷰 설정을 고쳐 쓰지 못하게 기본 브랜치의 설정을 읽는다
use_default_branch_settings() {
  local ref="origin/$CLAUDE_DEFAULT_BRANCH" path settings_copy index=0
  git fetch -q origin "$CLAUDE_DEFAULT_BRANCH" 2>/dev/null
  if ! git rev-parse -q --verify "$ref" >/dev/null; then
    echo "경고: $ref 를 찾지 못해 꺼낸 브랜치의 설정을 읽어요" >&2
    return 0
  fi

  SETTINGS_FILES=""
  for path in $(list_settings_files); do
    index=$((index + 1))
    settings_copy="/tmp/default-settings-$index.yml"
    copy_file_from_branch "$ref" "$path" "$settings_copy"
    SETTINGS_FILES="$SETTINGS_FILES $settings_copy"
  done

  MCP_CONFIG=/tmp/default-mcp.json
  copy_file_from_branch "$ref" .mcp.json "$MCP_CONFIG"
}

copy_file_from_branch() {
  local ref="$1" path="$2" copy="$3"
  if ! git show "$ref:$path" > "$copy" 2>/dev/null; then
    rm -f "$copy"
  fi
}

# 맞는 이름: FIGMA_TOKEN
VARIABLE_NAME_PATTERN='^[A-Za-z_][A-Za-z0-9_]*$'

# 여기서 내보내야 .mcp.json 의 ${이름} 이 풀린다
export_mcp_env() {
  local line mcp_env_name
  while IFS= read -r line; do
    line="${line%$'\r'}"
    mcp_env_name="${line%%=*}"
    if [[ "$line" == *=* && "$mcp_env_name" =~ $VARIABLE_NAME_PATTERN ]]; then
      export "$line"
      MCP_ENV_NAMES="${MCP_ENV_NAMES:-} $mcp_env_name"
    fi
  done <<< "${CLAUDE_MCP_ENV:-}"
  # 비밀 값을 가릴 때 다시 쓰므로 지우지 않고, 다른 프로그램에만 넘기지 않는다
  export -n CLAUDE_MCP_ENV
}

hide_secrets() {
  CLAUDE_MCP_ENV="${CLAUDE_MCP_ENV:-}" node "$SHARED_DIR/scrub-secrets.ts"
}

# 대상 저장소의 코드를 돌리는 명령에는 엔진의 비밀 값을 넘기지 않는다
run_without_secrets() {
  local secrets=(-u GITHUB_TOKEN -u CLAUDE_CODE_OAUTH_TOKEN -u CLAUDE_SKILLS_TOKEN -u CLAUDE_MCP_ENV) name
  for name in ${MCP_ENV_NAMES:-}; do
    secrets+=(-u "$name")
  done
  env "${secrets[@]}" "$@"
}
