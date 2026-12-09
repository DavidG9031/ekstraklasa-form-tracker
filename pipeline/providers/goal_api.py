from typing import Any
import requests
from pipeline.models import MatchRecord

BASE_URL = "https://api.goal-api.com/v1"
EKSTRAKLASA_ID = "cmr77dw8j00gerx06xvshbkow"


def _parse_optional_int(value: Any) -> int | None:
    if value is None or value == "":
        return None
    try:
        return int(value)
    except (TypeError, ValueError):
        return None


def _map_fixture_to_match(raw: dict[str, Any]) -> MatchRecord:
    home_obj = raw.get("homeTeam") or {}
    away_obj = raw.get("awayTeam") or {}

    home_goals = _parse_optional_int(raw.get("homeTeamFtScore"))
    if home_goals is None:
        home_goals = _parse_optional_int(raw.get("homeTeamScore"))

    away_goals = _parse_optional_int(raw.get("awayTeamFtScore"))
    if away_goals is None:
        away_goals = _parse_optional_int(raw.get("awayTeamScore"))

    return MatchRecord(
        match_id=str(raw.get("id", "")),
        season=str(raw.get("leagueYear", "")),
        round_label=str(raw.get("matchRound", "")),
        kickoff_utc=str(raw.get("kickoffUtc", "")),
        status=str(raw.get("matchStatus", "")),
        home_team_id=str(home_obj.get("id") or raw.get("homeTeamId") or ""),
        home_team_name=str(home_obj.get("name") or raw.get("homeTeamName") or ""),
        home_badge=home_obj.get("badge") or raw.get("teamHomeBadge"),
        away_team_id=str(away_obj.get("id") or raw.get("awayTeamId") or ""),
        away_team_name=str(away_obj.get("name") or raw.get("awayTeamName") or ""),
        away_badge=away_obj.get("badge") or raw.get("teamAwayBadge"),
        home_goals=home_goals,
        away_goals=away_goals,
    )


class GoalApiProvider:
    def __init__(
        self,
        api_key: str,
        league_id: str = EKSTRAKLASA_ID,
        base_url: str = BASE_URL,
        timeout: int = 30,
    ) -> None:
        self.league_id = league_id
        self.base_url = base_url.rstrip("/")
        self.timeout = timeout
        self._headers = {"Authorization": f"Bearer {api_key}"}

    def fetch_season_matches(self, season: str, page_size: int = 100) -> list[MatchRecord]:
        raw_fixtures: list[dict[str, Any]] = []
        offset = 0

        while True:
            response = requests.get(
                f"{self.base_url}/leagues/{self.league_id}/fixtures",
                headers=self._headers,
                params={"limit": page_size, "offset": offset},
                timeout=self.timeout,
            )
            response.raise_for_status()
            payload = response.json()

            batch = payload.get("data") or []
            if not isinstance(batch, list):
                raise ValueError("Nieoczekiwany format pola 'data' w odpowiedzi GOAL API.")

            raw_fixtures.extend(batch)

            pagination = payload.get("pagination") or {}
            if not pagination.get("hasMore") or not batch:
                break
            offset += page_size

        matches = [_map_fixture_to_match(item) for item in raw_fixtures]
        return [m for m in matches if m.season == season]