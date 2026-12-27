## 영향 범위 확인

이미 있는 파일을 고치기 전에 저장소 루트에서 `node /tmp/agent-run/shared/impact.js -- <고칠 파일 경로>...` 로 그 파일을 import 하는 파일을 확인해라.
출력의 상태가 complete 이면 목록이 전부다. truncated 이면 적힌 `--cursor` 값을 `--` 앞에 붙여 다음 묶음을 읽어라.
partial 이면 빠진 파일이 있을 수 있으니 '못 찾은 길'과 고칠 파일의 이름을 Grep 으로 확인해라.
