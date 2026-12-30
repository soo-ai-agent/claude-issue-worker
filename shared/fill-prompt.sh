# 남이 쓴 긴 글(리뷰 계약)은 맨 뒤에 넘긴다. 앞에 넘기면 그 글에 든 {{...}} 까지 채운다
fill_prompt() {
  local prompt_file="$1" prompt name_and_value name value
  shift
  prompt=$(cat "$prompt_file")
  for name_and_value in "$@"; do
    name="${name_and_value%%=*}"
    value="${name_and_value#*=}"
    # 값에 따옴표가 없으면 값 속의 & 가 찾은 글자로 바뀐다
    prompt=${prompt//"{{${name}}}"/"$value"}
  done
  printf '%s\n' "$prompt"
}
