# 실행 로그와 GitHub 실행 화면의 요약에 한 줄씩 남긴다

# 대시보드 로그 화면이 「── n/m 제목」 줄마다 상자를 나눈다
stage() {
  echo "── $*"
}

# 이 실행에서 한 일을 쉬운 한 문장으로 남긴다. save-run-log 가 마지막 「한 일: 」 줄을 로그 머리말의 did= 칸에 옮긴다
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
