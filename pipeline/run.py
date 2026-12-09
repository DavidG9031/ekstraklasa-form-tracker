from datetime import datetime, timezone
import json
import os
from pathlib import Path
from dotenv import load_dotenv
from pipeline.form_engine import compute_team_forms
from pipeline.providers.goal_api import GoalApiProvider

BASE_DIR = Path(__file__).resolve().parent.parent
DEFAULT_SEASON = "2026/2027"
OUTPUT_FILE = BASE_DIR / "data" / "ekstraklasa_2026_2027.json"


def main(season: str = DEFAULT_SEASON) -> None:
    load_dotenv(BASE_DIR / ".env")
    api_key = os.getenv("GOAL_API_KEY")
    if not api_key:
        raise ValueError("Brak klucza GOAL_API_KEY w pliku .env!")

    provider = GoalApiProvider(api_key=api_key)
    matches = provider.fetch_season_matches(season=season)
    summaries = compute_team_forms(matches)

    upcoming = sorted(
        (
            {
                "match_id": m.match_id,
                "round_label": m.round_label,
                "kickoff_utc": m.kickoff_utc,
                "home_team_id": m.home_team_id,
                "home_team_name": m.home_team_name,
                "away_team_id": m.away_team_id,
                "away_team_name": m.away_team_name,
            }
            for m in matches
            if not m.is_finished
        ),
        key=lambda item: (item["kickoff_utc"], item["match_id"]),
    )

    OUTPUT_FILE.parent.mkdir(parents=True, exist_ok=True)
    output_payload = {
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
        "season": season,
        "league": "Ekstraklasa",
        "total_matches": len(matches),
        "finished_matches": sum(1 for m in matches if m.is_finished),
        "upcoming_matches_count": len(upcoming),
        "teams": [s.to_dict() for s in summaries],
        "upcoming_matches": upcoming,
    }

    with open(OUTPUT_FILE, "w", encoding="utf-8") as f:
        json.dump(output_payload, f, ensure_ascii=False, indent=2)

    print(f"Zapisano plik: {OUTPUT_FILE}")
    print(f"Drużyny: {len(summaries)} | Rozegrane mecze: {output_payload['finished_matches']}")
    print("\nTop 5 wg aktualnego wskaźnika formy:")
    for rank, team in enumerate(summaries[:5], start=1):
        print(
            f"{rank}. {team.team_name} — forma: {team.current_form_index} "
            f"(ostatnie 5: {''.join(team.last_5_outcomes) or '-'}, pkt: {team.points})"
        )


if __name__ == "__main__":
    main()