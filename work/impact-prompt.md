## 영향 범위 확인

이미 있는 파일을 고치기 전에, 그 파일을 import 하는 파일을 저장소 루트에서 확인해라.

    node /tmp/agent-run/shared/impact.ts -- <고칠 파일 경로>...

출력의 상태에 따라 이렇게 한다.

- complete: 목록이 전부다.
- truncated: 적힌 `--cursor` 값을 `--` 앞에 붙여 다음 묶음을 읽는다.
- partial: 빠진 파일이 있을 수 있다. '못 찾은 길'과 고칠 파일의 이름을 Grep 으로 확인한다.
