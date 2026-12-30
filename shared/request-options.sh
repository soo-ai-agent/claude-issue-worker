# 사람이 대시보드의 프롬프트 칸에서 이번 요청에만 고른 모델, 노력, 스킬을 읽는다

# 대시보드(status/src/features/prompt/utils/prompt-options.ts)가 글의 맨 끝 줄에 붙인다. 이슈 코멘트에서는 보이지 않는다.
# 예: <!-- claude-options model=opus effort=high skills=commit-convention,review -->
REQUEST_OPTIONS_PATTERN='^<!-- claude-options (.*) -->$'
# 맞는 이름: opus, claude-opus-5-6. 인자로 그대로 넘어가므로 다른 글자는 받지 않는다
REQUEST_MODEL_PATTERN='^[A-Za-z0-9][A-Za-z0-9._-]*$'
# 맞는 이름: low, xhigh
REQUEST_EFFORT_PATTERN='^(low|medium|high|xhigh|max)$'
# 맞는 이름: a,commit-convention. 파일 주소가 되므로 . 으로 시작하는 이름은 받지 않는다
REQUEST_SKILLS_PATTERN='^[A-Za-z0-9_-][A-Za-z0-9_.-]*(,[A-Za-z0-9_-][A-Za-z0-9_.-]*)*$'

# 글에서 고른 것을 REQUEST_MODEL, REQUEST_EFFORT, REQUEST_SKILLS 에, 나머지 글을 REQUEST_TEXT 에 남긴다.
# 맨 끝 줄만 본다. 글 가운데에는 남이 쓴 이슈 제목이 섞일 수 있다
read_request_options() {
  local text="$1" last_line option value
  REQUEST_TEXT="$text"
  REQUEST_MODEL=""
  REQUEST_EFFORT=""
  REQUEST_SKILLS=""
  last_line="${text##*$'\n'}"
  if [[ ! "$last_line" =~ $REQUEST_OPTIONS_PATTERN ]]; then
    return 0
  fi
  REQUEST_TEXT=$(printf '%s' "${text%"$last_line"}")

  # default 는 「설정을 따름」이라 비워 둔다
  for option in ${BASH_REMATCH[1]}; do
    value="${option#*=}"
    case "$option" in
      *=default) ;;
      model=*) if [[ "$value" =~ $REQUEST_MODEL_PATTERN ]]; then REQUEST_MODEL="$value"; fi ;;
      effort=*) if [[ "$value" =~ $REQUEST_EFFORT_PATTERN ]]; then REQUEST_EFFORT="$value"; fi ;;
      skills=*) if [[ "$value" =~ $REQUEST_SKILLS_PATTERN ]]; then REQUEST_SKILLS="$value"; fi ;;
    esac
  done
  echo "이번 요청에서 고른 것 — 모델 ${REQUEST_MODEL:-설정대로}, 노력 ${REQUEST_EFFORT:-기본}, 스킬 ${REQUEST_SKILLS:-없음}"
}

# 고른 스킬의 글은 시스템 지시로 이미 실린다. 요청에 남은 「/이름」이 무엇인지만 알린다
print_request_skills_note() {
  local skill_name
  if [ -n "$REQUEST_SKILLS" ]; then
    printf '줄 맨 앞의 `/이름` 은 그 스킬(%s)을 따라 하라는 뜻이다. 뒤에 이어지는 글이 그 스킬에 주는 말이다.\n\n' "$REQUEST_SKILLS"
  fi
  # 대시보드는 기본 브랜치의 스킬을 보여 주므로, 먼저 갈라진 작업 브랜치에는 그 스킬이 없을 수 있다
  for skill_name in $(printf '%s' "$REQUEST_SKILLS" | tr ',' ' '); do
    if [ -z "$(find_skill_file "$skill_name")" ]; then
      printf '스킬 `%s` 는 이 브랜치에 없어 읽지 못했다. 따르지 못했다고 답에 알린다.\n\n' "$skill_name"
    fi
  done
}
