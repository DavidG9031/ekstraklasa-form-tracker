from collections import defaultdict
from pipeline.models import MatchRecord, TeamFormSummary, TeamMatchForm

POINTS_BY_OUTCOME = {"W": 3, "D": 1, "L": 0}
BASE_SCORE_BY_OUTCOME = {"W": 100.0, "D": 45.0, "L": 0.0}
EMA_ALPHA = 0.35  # Waga najnowszego meczu w średniej wykładniczej (0..1)
GOAL_DIFF_BONUS_PER_GOAL = 4.0
MAX_GOAL_DIFF_BONUS = 12.0


def _resolve_outcome(goals_for: int, goals_against: int) -> str:
    if goals_for > goals_against:
        return "W"
    if goals_for == goals_against:
        return "D"
    return "L"


def _match_performance_score(goals_for: int, goals_against: int) -> float:
    outcome = _resolve_outcome(goals_for, goals_against)
    base = BASE_SCORE_BY_OUTCOME[outcome]
    goal_diff = goals_for - goals_against
    bonus = max(-MAX_GOAL_DIFF_BONUS, min(MAX_GOAL_DIFF_BONUS, goal_diff * GOAL_DIFF_BONUS_PER_GOAL))
    return max(0.0, min(100.0, base + bonus))


def compute_team_forms(matches: list[MatchRecord]) -> list[TeamFormSummary]:
    """Liczy chronologiczną historię i bieżący wskaźnik formy dla każdej drużyny."""
    finished = sorted(
        (m for m in matches if m.is_finished),
        key=lambda m: (m.kickoff_utc, m.match_id),
    )

    # Rejestrujemy wszystkie drużyny występujące w sezonie (także te, które mają mało meczów)
    team_meta: dict[str, tuple[str, str | None]] = {}
    for m in matches:
        team_meta[m.home_team_id] = (m.home_team_name, m.home_badge)
        team_meta[m.away_team_id] = (m.away_team_name, m.away_badge)

    ema_by_team: dict[str, float | None] = {team_id: None for team_id in team_meta}
    history_by_team: dict[str, list[TeamMatchForm]] = defaultdict(list)
    stats_by_team: dict[str, dict[str, int]] = {
        team_id: {"played": 0, "wins": 0, "draws": 0, "losses": 0, "gf": 0, "ga": 0, "pts": 0}
        for team_id in team_meta
    }

    for match in finished:
        assert match.home_goals is not None and match.away_goals is not None

        sides = [
            (
                match.home_team_id,
                match.away_team_id,
                match.away_team_name,
                True,
                match.home_goals,
                match.away_goals,
            ),
            (
                match.away_team_id,
                match.home_team_id,
                match.home_team_name,
                False,
                match.away_goals,
                match.home_goals,
            ),
        ]

        for team_id, opp_id, opp_name, is_home, gf, ga in sides:
            outcome = _resolve_outcome(gf, ga)
            pts = POINTS_BY_OUTCOME[outcome]
            perf = _match_performance_score(gf, ga)

            prev_ema = ema_by_team[team_id]
            new_ema = perf if prev_ema is None else (EMA_ALPHA * perf + (1.0 - EMA_ALPHA) * prev_ema)
            ema_by_team[team_id] = new_ema

            st = stats_by_team[team_id]
            st["played"] += 1
            st["gf"] += gf
            st["ga"] += ga
            st["pts"] += pts
            if outcome == "W":
                st["wins"] += 1
            elif outcome == "D":
                st["draws"] += 1
            else:
                st["losses"] += 1

            history_by_team[team_id].append(
                TeamMatchForm(
                    match_id=match.match_id,
                    round_label=match.round_label,
                    kickoff_utc=match.kickoff_utc,
                    opponent_id=opp_id,
                    opponent_name=opp_name,
                    is_home=is_home,
                    goals_for=gf,
                    goals_against=ga,
                    outcome=outcome,
                    points_earned=pts,
                    form_index=round(new_ema, 2),
                )
            )

    summaries: list[TeamFormSummary] = []
    for team_id, (name, badge) in team_meta.items():
        st = stats_by_team[team_id]
        hist = history_by_team[team_id]
        current_form = round(ema_by_team[team_id] or 0.0, 2)
        last_5 = [item.outcome for item in hist[-5:]]

        summaries.append(
            TeamFormSummary(
                team_id=team_id,
                team_name=name,
                badge=badge,
                played=st["played"],
                wins=st["wins"],
                draws=st["draws"],
                losses=st["losses"],
                goals_for=st["gf"],
                goals_against=st["ga"],
                points=st["pts"],
                current_form_index=current_form,
                last_5_outcomes=last_5,
                history=hist,
            )
        )

    summaries.sort(key=lambda s: (-s.current_form_index, -s.points, s.team_name))
    return summaries