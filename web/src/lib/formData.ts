import fs from "node:fs/promises";
import path from "node:path";
import { unstable_cache } from "next/cache";

export interface TeamMatchForm {
  match_id: string;
  round_label: string;
  kickoff_utc: string;
  opponent_id: string;
  opponent_name: string;
  is_home: boolean;
  goals_for: number;
  goals_against: number;
  outcome: "W" | "D" | "L" | string;
  points_earned: number;
  form_index: number;
}

export interface TeamFormSummary {
  team_id: string;
  team_name: string;
  badge: string | null;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goals_for: number;
  goals_against: number;
  points: number;
  current_form_index: number;
  last_5_outcomes: string[];
  history: TeamMatchForm[];
}

export interface UpcomingMatch {
  match_id: string;
  round_label: string;
  kickoff_utc: string;
  home_team_id: string;
  home_team_name: string;
  away_team_id: string;
  away_team_name: string;
}

export interface EkstraklasaDataset {
  generated_at_utc: string;
  season: string;
  league: string;
  total_matches: number;
  finished_matches: number;
  upcoming_matches_count: number;
  teams: TeamFormSummary[];
  upcoming_matches: UpcomingMatch[];
}

async function readDatasetFromDisk(): Promise<EkstraklasaDataset> {
  // process.cwd() przy uruchomieniu z folderu `web/` to `.../ekstraklasa-form-tracker/web`
  const filePath = path.resolve(process.cwd(), "..", "data", "ekstraklasa_2026_2027.json");
  const raw = await fs.readFile(filePath, "utf-8");
  return JSON.parse(raw) as EkstraklasaDataset;
}

export const loadEkstraklasaDataset = unstable_cache(
  readDatasetFromDisk,
  ["ekstraklasa-2026-2027-dataset"],
  { revalidate: 60 }
);