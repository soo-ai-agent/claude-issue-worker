"""작업 저장소의 설정을 읽는다."""
import os
import sys
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from github import REPOSITORY_URL, send_request


def read_settings() -> dict[str, str]:
    """설정 파일과 환경변수를 합친다. 환경변수가 이기고, 앞 파일이 뒤 파일을 이긴다(셸 역할과 같음).

    파일이 없거나 PyYAML 이 없으면 환경변수만 쓴다.
    """
    settings = {}
    paths = os.environ.get("CLAUDE_SETTINGS", ".github/claude.yml").split()
    # 나중에 넣은 값이 이기므로 뒤 파일부터 넣는다
    for path in reversed(paths):
        try:
            values = read_settings_file(path)
        except Exception as error:  # 설정을 못 읽어도 지켜보기는 기본값으로 돈다
            print(f"설정 파일을 읽지 못했어요({path}) — 엔진 기본값으로 돌아요: {error}", file=sys.stderr)
            continue
        for name, value in values.items():
            if not isinstance(value, (dict, list)):
                settings[str(name)] = str(value)
    for name, value in os.environ.items():
        if name.startswith("CLAUDE_"):
            settings[name] = value
    return settings


def read_settings_file(path: str) -> dict:
    import yaml  # PyYAML 이 없으면 read_settings 가 기본값으로 돌게 여기서 부른다

    # 브랜치를 적지 않아 기본 브랜치의 파일을 읽는다
    text = send_request(f"{REPOSITORY_URL}/contents/{path}", accept="application/vnd.github.raw+json").decode()
    values = yaml.load(text, Loader=yaml.BaseLoader) or {}
    # 값을 variables 아래에 모아 적은 파일도 있다
    return values.get("variables") or values


def setting_number(settings: dict[str, str], name: str, default: int) -> int:
    try:
        return int(settings.get(name, default))
    except ValueError:
        return default


def setting_time_zone(settings: dict[str, str]) -> ZoneInfo:
    name = settings.get("CLAUDE_TIME_ZONE") or "Asia/Seoul"
    try:
        return ZoneInfo(name)
    except (ZoneInfoNotFoundError, ValueError):
        print(f"CLAUDE_TIME_ZONE 값 {name!r} 은 시간대 이름이 아니에요 — Asia/Seoul 로 돌아요 (예: Asia/Seoul, UTC)",
              file=sys.stderr)
        return ZoneInfo("Asia/Seoul")
