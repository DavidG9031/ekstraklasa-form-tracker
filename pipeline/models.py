from dataclasses import dataclass, asdict
from typing import Any


@dataclass(frozen=True)
class MatchRecord:
    match_id: str
    season: str
    round_label: str
    kickoff_utc: str
    status: str  # np. "FINISHED", "SCHEDULED"
    home_team_id: str
    home_team_name: str
    home_badge: str | None
    away_team_id: str
    away_team_name: str
    away_badge: str | None
    home_goals: int | None
    away_goals: int | None

    @property
    def is_finished(self) -> bool:
        return (
            self.status == "FINISHED"
            and self.home_goals is not None
            and self.away_goals is not None
        )


@dataclass
class TeamMatchForm:
    match_id: str
    round_label: str
    kickoff_utc: str
    opponent_id: str
    opponent_name: str
    is_home: bool
    goals_for: int
    goals_against: int
    outcome: str  # "W", "D", "L"
    points_earned: int
    form_index: float


@dataclass
class TeamFormSummary:
    team_id: str
    team_name: str
    badge: str | None
    played: int
    wins: int
    draws: int
    losses: int
    goals_for: int
    goals_against: int
    points: int
    current_form_index: float
    last_5_outcomes: list[str]
    history: list[TeamMatchForm]

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)