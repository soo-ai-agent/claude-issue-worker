get_final_verdict() {
  local report_file="$1" test_exit_code="$2"
  if [ "$test_exit_code" != "0" ]; then
    echo FAILED
    return 0
  fi
  read_verdict "$report_file"
}
