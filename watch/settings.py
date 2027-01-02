import os
import sys
import urllib.error
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

import yaml

from github import REPOSITORY_URL, send_request


# 셸 역할(shared/settings.sh)과 같게 환경변수가 이기고, 앞 파일이 뒤 파일을 이긴다
def read_settings() -> dict[str, str]:
    settings = {}
    paths = os.environ.get("CLAUDE_SETTINGS", ".github/claude.yml").split()
    for path in reversed(paths):
        for name, value in read_settings_file(path).items():
            if isinstance(value, str) and value != "":
                settings[name] = value
    for name, value in os.environ.items():
        if name.startswith("CLAUDE_") and value != "":
            settings[name] = value
    return settings


def read_settings_file(path: str) -> dict:
    # 브랜치를 적지 않아 기본 브랜치의 파일을 읽는다
    try:
        text = send_request(f"{REPOSITORY_URL}/contents/{path}", accept="application/vnd.github.raw+json").decode()
    except urllib.error.HTTPError as error:
        if error.code != 404:
            raise
        print(f"설정 파일 없음({path}) — 엔진 기본값으로 돌아요", file=sys.stderr)
        return {}
    values = yaml.load(text, Loader=yaml.BaseLoader) or {}
    # 값을 variables 아래에 모아 적은 파일도 있다
    return values.get("variables") or values


def read_number_setting(settings: dict[str, str], name: str, default: int) -> int:
    try:
        return int(settings.get(name, default))
    except ValueError:
        return default


def read_time_zone_setting(settings: dict[str, str]) -> ZoneInfo:
    name = settings.get("CLAUDE_TIME_ZONE", "Asia/Seoul")
    try:
        return ZoneInfo(name)
    except (ZoneInfoNotFoundError, ValueError):
        print(f"CLAUDE_TIME_ZONE 값 {name!r} 은 시간대 이름이 아니에요 — Asia/Seoul 로 돌아요 (예: Asia/Seoul, UTC)",
              file=sys.stderr)
        return ZoneInfo("Asia/Seoul")
