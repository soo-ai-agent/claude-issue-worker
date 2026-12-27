# 이 파일이 하는 일: 지시문 파일(.md)의 {{이름}} 자리에 값을 채운다.

# 쓰기: fill_prompt <지시문 파일> <이름=값>...
# 예: fill_prompt test-prompt.md "TEST_COMMAND=npm test" 는 {{TEST_COMMAND}} 자리에 npm test 를 넣는다.
# 값은 적은 차례대로 넣는다. 남이 쓴 긴 글(리뷰 계약)은 맨 뒤에 적는다. 그래야 그 글에 든 {{...}} 를 또 채우지 않는다.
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
