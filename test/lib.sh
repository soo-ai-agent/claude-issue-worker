# 이 파일이 하는 일: 테스터의 보고와 테스트 명령의 종료 코드를 합쳐 최종 판정을 낸다. 테스트 명령이 실패하면 늘 실패다.
final_verdict() {
  local report_file="$1" test_exit_code="$2"
  if [ "$test_exit_code" != "0" ]; then
    echo FAILED
    return 0
  fi
  read_verdict "$report_file"
}
