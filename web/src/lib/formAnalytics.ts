import type { EkstraklasaDataset, TeamFormSummary } from "./formData";

export type ViewMode = "form" | "points" | "home" | "away";

export interface EnrichedTeamRow {
  team: TeamFormSummary;
  pointsRank: number;
  formRank: number;
  homeMatches: number;
  homeWins: number;
  homeDraws: number;
  homeLosses: number;
  homeGoalsFor: number;
  homeGoalsAgainst: number;
  homePoints: number;
  homeFormIndex: number;
  awayMatches: number;
  awayWins: number;
  awayDraws: number;
  awayLosses: number;
  awayGoalsFor: number;
  awayGoalsAgainst: number;
  awayPoints: number;
  awayFormIndex: number;
}

export function buildEnrichedRows(dataset: EkstraklasaDataset): EnrichedTeamRow[] {
  const teams = dataset.teams;

  // Klasyczna kolejność ligowa: punkty, bilans bramkowy, bramki zdobyte, nazwa
  const byPoints = [...teams].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    const gdA = a.goals_for - a.goals_against;
    const gdB = b.goals_for - b.goals_against;
    if (gdB !== gdA) return gdB - gdA;
    if (b.goals_for !== a.goals_for) return b.goals_for - a.goals_for;
    return a.team_name.localeCompare(b.team_name, "pl");
  });

  // Ranking formy: current_form_index, punkty, nazwa
  const byForm = [...teams].sort((a, b) => {
    if (b.current_form_index !== a.current_form_index) {
      return b.current_form_index - a.current_form_index;
    }
    if (b.points !== a.points) return b.points - a.points;
    return a.team_name.localeCompare(b.team_name, "pl");
  });

  const pointsRankMap = new Map<string, number>();
  byPoints.forEach((t, idx) => pointsRankMap.set(t.team_id, idx + 1));

  const formRankMap = new Map<string, number>();
  byForm.forEach((t, idx) => formRankMap.set(t.team_id, idx + 1));

  return teams.map((team) => {
    const homeItems = team.history.filter((h) => h.is_home);
    const awayItems = team.history.filter((h) => !h.is_home);

    const sumStats = (items: typeof team.history) => {
      let wins = 0;
      let draws = 0;
      let losses = 0;
      let gf = 0;
      let ga = 0;
      let pts = 0;
      let lastForm = 0;

      for (const item of items) {
        gf += item.goals_for;
        ga += item.goals_against;
        pts += item.points_earned;
        lastForm = item.form_index;
        if (item.outcome === "W") wins += 1;
        else if (item.outcome === "D") draws += 1;
        else losses += 1;
      }

      const ppgScore = items.length > 0 ? Number(((pts / (items.length * 3)) * 100).toFixed(1)) : 0;

      return {
        matches: items.length,
        wins,
        draws,
        losses,
        gf,
        ga,
        pts,
        lastForm,
        ppgScore,
      };
    };

    const home = sumStats(homeItems);
    const away = sumStats(awayItems);

    return {
      team,
      pointsRank: pointsRankMap.get(team.team_id) ?? 0,
      formRank: formRankMap.get(team.team_id) ?? 0,
      homeMatches: home.matches,
      homeWins: home.wins,
      homeDraws: home.draws,
      homeLosses: home.losses,
      homeGoalsFor: home.gf,
      homeGoalsAgainst: home.ga,
      homePoints: home.pts,
      // Wskaźnik dom/wyjazd na v1: % wywalczonych punktów u siebie / na wyjeździe
      homeFormIndex: home.ppgScore,
      awayMatches: away.matches,
      awayWins: away.wins,
      awayDraws: away.draws,
      awayLosses: away.losses,
      awayGoalsFor: away.gf,
      awayGoalsAgainst: away.ga,
      awayPoints: away.pts,
      awayFormIndex: away.ppgScore,
    };
  });
}

export function sortRowsByView(rows: EnrichedTeamRow[], view: ViewMode): EnrichedTeamRow[] {
  const copy = [...rows];
  switch (view) {
    case "points":
      return copy.sort((a, b) => a.pointsRank - b.pointsRank);
    case "home":
      return copy.sort((a, b) => {
        if (b.homeFormIndex !== a.homeFormIndex) return b.homeFormIndex - a.homeFormIndex;
        return b.homePoints - a.homePoints;
      });
    case "away":
      return copy.sort((a, b) => {
        if (b.awayFormIndex !== a.awayFormIndex) return b.awayFormIndex - a.awayFormIndex;
        return b.awayPoints - a.awayPoints;
      });
    case "form":
    default:
      return copy.sort((a, b) => a.formRank - b.formRank);
  }
}