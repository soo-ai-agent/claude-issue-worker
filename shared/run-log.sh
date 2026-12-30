# 대시보드 로그 화면이 「── n/m 제목」 줄마다 상자를 나눈다
print_stage() {
  echo "── $*"
}

# save-run-log 가 「한 일: 」 줄을 찾아 로그 머리말에 옮긴다
say_did() {
  echo "한 일: $*"
}

write_summary() {
  local line="$1"
  if [ -z "$GITHUB_STEP_SUMMARY" ]; then
    return 0
  fi
  printf '%s\n' "$line" >> "$GITHUB_STEP_SUMMARY"
}
