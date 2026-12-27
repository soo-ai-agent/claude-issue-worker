# 환경변수와 작업 저장소의 설정 파일(.github/claude.yml)을 읽는다. 비밀 값을 Claude 에만 넘기는 일도 여기서 한다

check_env() {
  local name
  for name in "$@"; do
    if ! printenv "$name" >/dev/null; then
      stop_with_message "환경변수 없음: $name"
    fi
  done
}

# 설정 파일의 값을 환경변수로 내보낸다. 이미 있는 환경변수는 그대로 둔다
read_settings() {
  local settings_script=/tmp/agent-settings.sh
  # shellcheck disable=SC2086
  if ! python3 "$SHARED_DIR/read-settings.py" ${SETTINGS_FILES:-$(settings_file_paths)} > "$settings_script"; then
    stop_with_message "설정 파일을 읽지 못했어요 — YAML 문법과 PyYAML 설치를 확인하세요"
  fi
  . "$settings_script"
  export_mcp_env
  fetch_shared_skills
}

settings_file_paths() {
  if [ -n "$CLAUDE_SETTINGS" ]; then
    echo "$CLAUDE_SETTINGS"
  else
    echo .github/claude.yml
  fi
}

# 테스터와 리뷰어는 PR 브랜치를 꺼내 둔다. 설정 파일과 .mcp.json 은 기본 브랜치의 것을 읽게 해서
# 대시보드에서 바꾼 설정이 열린 PR 에도 바로 들고, PR 이 제 테스트 명령이나 리뷰 설정을 고쳐 쓰지 못하게 한다
use_default_branch_settings() {
  local ref="origin/$CLAUDE_DEFAULT_BRANCH" path settings_copy index=0
  git fetch -q origin "$CLAUDE_DEFAULT_BRANCH" 2>/dev/null
  if ! git rev-parse -q --verify "$ref" >/dev/null; then
    echo "경고: $ref 를 찾지 못해 꺼낸 브랜치의 설정을 읽어요" >&2
    return 0
  fi

  SETTINGS_FILES=""
  for path in $(settings_file_paths); do
    index=$((index + 1))
    settings_copy="/tmp/default-settings-$index.yml"
    copy_file_from_branch "$ref" "$path" "$settings_copy"
    SETTINGS_FILES="$SETTINGS_FILES $settings_copy"
  done

  MCP_CONFIG=/tmp/default-mcp.json
  copy_file_from_branch "$ref" .mcp.json "$MCP_CONFIG"
}

# 브랜치에 그 파일이 없으면 사본도 지운다. 앞선 실행이 남긴 사본을 읽지 않게 한다
copy_file_from_branch() {
  local ref="$1" path="$2" copy="$3"
  if ! git show "$ref:$path" > "$copy" 2>/dev/null; then
    rm -f "$copy"
  fi
}

# 맞는 이름: FIGMA_TOKEN
VARIABLE_NAME_PATTERN='^[A-Za-z_][A-Za-z0-9_]*$'

# 워크플로가 넘긴 비밀 CLAUDE_MCP_ENV(한 줄에 이름=값)를 내보내 .mcp.json 의 ${이름} 이 풀리게 한다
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
  unset CLAUDE_MCP_ENV
}

# 대상 저장소의 글을 다루는 명령을 엔진의 비밀 없이 돌린다(테스트 명령, 영향 범위 계산)
without_secrets() {
  local secrets=(-u GITHUB_TOKEN -u CLAUDE_CODE_OAUTH_TOKEN -u CLAUDE_SKILLS_TOKEN -u CLAUDE_MCP_ENV) name
  for name in ${MCP_ENV_NAMES:-}; do
    secrets+=(-u "$name")
  done
  env "${secrets[@]}" "$@"
}
