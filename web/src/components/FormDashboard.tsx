"use client";

import { Fragment, useMemo, useState } from "react";
import type { EkstraklasaDataset, TeamFormSummary, UpcomingMatch } from "@/lib/formData";
import {
  buildEnrichedRows,
  sortRowsByView,
  type EnrichedTeamRow,
  type ViewMode,
} from "@/lib/formAnalytics";

interface FormDashboardProps {
  dataset: EkstraklasaDataset;
}

const VIEW_TABS: { id: ViewMode; label: string; hint: string }[] = [
  {
    id: "form",
    label: "Ranking formy",
    hint: "Kliknij dowolny klub, aby rozwinąć jego kartę z wykresem formy i historią meczów.",
  },
  {
    id: "points",
    label: "Tabela punktowa",
    hint: "Klasyczna kolejność po punktach i bilansie bramek z podglądem formy.",
  },
  {
    id: "home",
    label: "U siebie",
    hint: "Skuteczność punktowa (%) oraz bilans w meczach domowych.",
  },
  {
    id: "away",
    label: "Na wyjeździe",
    hint: "Skuteczność punktowa (%) oraz bilans w meczach wyjazdowych.",
  },
];

function getFormScoreColor(value: number | null): {
  color: string;
  backgroundColor: string;
  borderColor: string;
} {
  if (value === null || Number.isNaN(value)) {
    return {
      color: "#94a3b8",
      backgroundColor: "rgba(15, 23, 42, 0.7)",
      borderColor: "rgba(255, 255, 255, 0.1)",
    };
  }

  const clamped = Math.max(0, Math.min(100, value));
  // 0 -> 0° (czerwień), 50 -> 48° (żółty/bursztynowy), 100 -> 142° (zieleń)
  const hue =
    clamped <= 50
      ? (clamped / 50) * 48
      : 48 + ((clamped - 50) / 50) * 94;

  return {
    color: `hsl(${hue.toFixed(0)} 88% 66%)`,
    backgroundColor: `hsla(${hue.toFixed(0)} 85% 50% / 0.14)`,
    borderColor: `hsla(${hue.toFixed(0)} 85% 55% / 0.32)`,
  };
}

function OutcomePillWithTooltip({ match }: { match: TeamFormSummary["history"][number] }) {
  const styles: Record<string, string> = {
    W: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
    D: "bg-amber-500/15 text-amber-300 border-amber-500/30",
    L: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  };
  const cls = styles[match.outcome] ?? "bg-slate-800 text-slate-300 border-slate-700";
  const venueLabel = match.is_home ? "Dom" : "Wyjazd";

  return (
    <div className="relative group inline-flex">
      <span
        className={`inline-flex items-center justify-center w-5 h-5 rounded text-[11px] font-semibold border cursor-default ${cls}`}
      >
        {match.outcome}
      </span>

      <div className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute bottom-full right-0 mb-2 z-30 w-max max-w-[240px] rounded-lg bg-slate-950 border border-white/15 px-2.5 py-1.5 text-[11px] text-slate-200 shadow-xl">
        <div className="font-semibold text-white truncate">
          {venueLabel} vs {match.opponent_name}
        </div>
        <div className="font-mono text-slate-300 tabular-nums">
          Wynik: {match.goals_for}:{match.goals_against} • Kol. {match.round_label}
        </div>
      </div>
    </div>
  );
}

function FormBar({ value }: { value: number }) {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div className="flex items-center gap-2.5 min-w-[125px]">
      <div className="h-2 flex-1 rounded-full bg-slate-800 overflow-hidden">
        <div
          className="h-full rounded-full bg-gradient-to-r from-sky-400 via-emerald-400 to-emerald-300 transition-all duration-300"
          style={{ width: `${clamped}%` }}
        />
      </div>
      <span className="font-mono text-xs font-semibold text-slate-100 tabular-nums w-11 text-right">
        {value.toFixed(1)}
      </span>
    </div>
  );
}

function FormTrajectoryChart({ history }: { history: TeamFormSummary["history"] }) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  if (history.length === 0) {
    return <p className="text-xs text-slate-500">Brak rozegranych meczów do narysowania wykresu.</p>;
  }

  const width = 640;
  const height = 190;
  const padLeft = 36;
  const padRight = 16;
  const padTop = 16;
  const padBottom = 28;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const points = history.map((item, idx) => {
    const x =
      history.length === 1
        ? padLeft + innerW / 2
        : padLeft + (idx / (history.length - 1)) * innerW;
    const clampedVal = Math.max(0, Math.min(100, item.form_index));
    const y = padTop + (1 - clampedVal / 100) * innerH;
    return { x, y, item, index: idx };
  });

  const activePoint = hoveredIndex !== null ? points[hoveredIndex] ?? null : null;

  const linePath = points
    .map((pt, idx) => `${idx === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(" ");

  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padTop + innerH).toFixed(
          1
        )} L ${points[0].x.toFixed(1)} ${(padTop + innerH).toFixed(1)} Z`
      : "";

  const yTicks = [0, 25, 50, 75, 100];

  return (
    <div className="space-y-2.5">
      <div className="min-h-[34px] flex items-center justify-between gap-3 px-3 py-1.5 rounded-lg bg-slate-950/90 border border-white/10 text-xs">
        {activePoint ? (
          <>
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-slate-900 text-slate-300 border border-white/10 shrink-0">
                Kol. {activePoint.item.round_label}
              </span>
              <span className="text-slate-200 truncate">
                {activePoint.item.is_home ? "Dom" : "Wyjazd"} vs{" "}
                <strong className="text-white font-semibold">{activePoint.item.opponent_name}</strong>
              </span>
              <span className="font-mono text-white font-semibold shrink-0 tabular-nums">
                {activePoint.item.goals_for}:{activePoint.item.goals_against}
              </span>
            </div>
            <div className="font-mono text-emerald-300 font-semibold shrink-0 tabular-nums">
              Forma: {activePoint.item.form_index.toFixed(1)}
            </div>
          </>
        ) : (
          <span className="text-xs text-slate-400">
            Najedź na punkt na wykresie, aby podejrzeć szczegóły meczu.
          </span>
        )}
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full min-w-[460px] h-48 select-none"
          role="img"
          aria-label="Wykres przebiegu indeksu formy w sezonie"
        >
          <defs>
            <linearGradient id="formAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#34d399" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#34d399" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {yTicks.map((tick) => {
            const y = padTop + (1 - tick / 100) * innerH;
            return (
              <g key={tick}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="rgba(255,255,255,0.08)"
                  strokeDasharray="3 3"
                />
                <text
                  x={padLeft - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-slate-500 text-[10px] font-mono"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {areaPath && <path d={areaPath} fill="url(#formAreaGrad)" />}
          {linePath && (
            <path
              d={linePath}
              fill="none"
              stroke="#34d399"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {activePoint && (
            <line
              x1={activePoint.x}
              y1={padTop}
              x2={activePoint.x}
              y2={padTop + innerH}
              stroke="rgba(255,255,255,0.22)"
              strokeDasharray="2 2"
            />
          )}

          {points.map((pt) => {
            const isHovered = hoveredIndex === pt.index;
            const dotColor =
              pt.item.outcome === "W"
                ? "#34d399"
                : pt.item.outcome === "D"
                ? "#fbbf24"
                : "#fb7185";

            return (
              <g
                key={pt.item.match_id}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredIndex(pt.index)}
                onMouseLeave={() => setHoveredIndex(null)}
              >
                <circle cx={pt.x} cy={pt.y} r="10" fill="transparent" />

                {isHovered && (
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r="8.5"
                    fill={dotColor}
                    fillOpacity="0.24"
                    stroke={dotColor}
                    strokeWidth="1.5"
                  />
                )}

                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isHovered ? "5.4" : "3.6"}
                  fill={dotColor}
                  stroke="#ffffff"
                  strokeWidth={isHovered ? "1.8" : "1.2"}
                />

                {(pt.index === 0 ||
                  pt.index === points.length - 1 ||
                  pt.index % 4 === 0 ||
                  isHovered) && (
                  <text
                    x={pt.x}
                    y={height - 8}
                    textAnchor="middle"
                    className={`text-[10px] font-mono ${
                      isHovered ? "fill-white font-semibold" : "fill-slate-500"
                    }`}
                  >
                    {pt.item.round_label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

function ExpandedClubCard({
  row,
  upcomingMatches,
}: {
  row: EnrichedTeamRow;
  upcomingMatches: UpcomingMatch[];
}) {
  const { team } = row;
  const history = team.history;
  const prevForm = history.length > 1 ? history[history.length - 2].form_index : null;
  const deltaFromPrev =
    prevForm !== null ? Number((team.current_form_index - prevForm).toFixed(2)) : null;

  const nextMatch = upcomingMatches.find(
    (m) => m.home_team_id === team.team_id || m.away_team_id === team.team_id
  );

  let nextMatchLabel = "Brak zaplanowanego meczu w danych";
  if (nextMatch) {
    const isHome = nextMatch.home_team_id === team.team_id;
    const rival = isHome ? nextMatch.away_team_name : nextMatch.home_team_name;
    nextMatchLabel = `${isHome ? "Dom" : "Wyjazd"} vs ${rival} (Kol. ${nextMatch.round_label})`;
  }

  const homeMaxPoints = row.homeMatches * 3;
  const awayMaxPoints = row.awayMatches * 3;

  return (
    <div className="p-4 sm:p-6 bg-slate-950/75 border-t border-white/10 space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl bg-slate-900/90 border border-white/10 p-3.5">
          <div className="text-[11px] uppercase tracking-wider text-slate-400">
            Aktualny indeks formy
          </div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-xl font-bold font-mono text-white tabular-nums">
              {team.current_form_index.toFixed(1)}
            </span>
            {deltaFromPrev !== null && (
              <span
                className={`text-xs font-mono tabular-nums ${
                  deltaFromPrev >= 0 ? "text-emerald-400" : "text-rose-400"
                }`}
              >
                {deltaFromPrev >= 0 ? `+${deltaFromPrev.toFixed(2)}` : deltaFromPrev.toFixed(2)}
              </span>
            )}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            Pozycja w formie: #{row.formRank} • Tabela: #{row.pointsRank}
          </div>
        </div>

        <div className="rounded-xl bg-slate-900/90 border border-white/10 p-3.5">
          <div className="text-[11px] uppercase tracking-wider text-slate-400">
            Punkty u siebie
          </div>
          <div className="mt-1 text-xl font-bold font-mono text-slate-100 tabular-nums">
            {row.homePoints}{" "}
            <span className="text-sm font-normal text-slate-400">/ {homeMaxPoints} pkt</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-400 font-mono tabular-nums">
            {row.homeMatches}M ({row.homeWins}-{row.homeDraws}-{row.homeLosses}) • Bilans bramek:{" "}
            {row.homeGoalsFor}:{row.homeGoalsAgainst}
          </div>
        </div>

        <div className="rounded-xl bg-slate-900/90 border border-white/10 p-3.5">
          <div className="text-[11px] uppercase tracking-wider text-slate-400">
            Punkty na wyjeździe
          </div>
          <div className="mt-1 text-xl font-bold font-mono text-slate-100 tabular-nums">
            {row.awayPoints}{" "}
            <span className="text-sm font-normal text-slate-400">/ {awayMaxPoints} pkt</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-400 font-mono tabular-nums">
            {row.awayMatches}M ({row.awayWins}-{row.awayDraws}-{row.awayLosses}) • Bilans bramek:{" "}
            {row.awayGoalsFor}:{row.awayGoalsAgainst}
          </div>
        </div>

        <div className="rounded-xl bg-slate-900/90 border border-white/10 p-3.5">
          <div className="text-[11px] uppercase tracking-wider text-slate-400">
            Najbliższe spotkanie
          </div>
          <div className="mt-1.5 text-sm font-semibold text-emerald-300 leading-snug">
            {nextMatchLabel}
          </div>
          {nextMatch?.kickoff_utc && (
            <div className="mt-1 text-[11px] text-slate-500 font-mono">
              {new Date(nextMatch.kickoff_utc).toLocaleString("pl-PL", {
                dateStyle: "short",
                timeStyle: "short",
              })}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 rounded-xl bg-slate-900/70 border border-white/10 p-4">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Przebieg formy w sezonie ({history.length} meczów)
            </h3>
          </div>
          <FormTrajectoryChart history={history} />
        </div>

        <div className="lg:col-span-5 rounded-xl bg-slate-900/70 border border-white/10 p-4 flex flex-col">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2.5">
            Rozegrane mecze klubu
          </h3>
          <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
            {[...history].reverse().map((m) => {
              const badgeStyle =
                m.outcome === "W"
                  ? "text-emerald-300 bg-emerald-500/15 border-emerald-500/30"
                  : m.outcome === "D"
                  ? "text-amber-300 bg-amber-500/15 border-amber-500/30"
                  : "text-rose-300 bg-rose-500/15 border-rose-500/30";
              return (
                <div
                  key={m.match_id}
                  className="flex items-center justify-between gap-2 text-xs py-1.5 px-2.5 rounded-lg bg-slate-950/70 border border-white/5"
                >
                  <div
                    className="flex items-center gap-2 min-w-0"
                    title={`Indeks formy ${team.team_name} po tym meczu: ${m.form_index.toFixed(1)}`}
                  >
                    <span
                      className={`w-5 h-5 rounded border flex items-center justify-center font-semibold text-[11px] shrink-0 ${badgeStyle}`}
                    >
                      {m.outcome}
                    </span>
                    <span className="text-[11px] font-mono text-slate-500 shrink-0">
                      K.{m.round_label}
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-900 text-slate-400 border border-white/10 shrink-0">
                      {m.is_home ? "Dom" : "Wyjazd"}
                    </span>
                    <span className="text-slate-200 truncate">{m.opponent_name}</span>
                  </div>

                  <div className="flex items-center gap-3 shrink-0 font-mono tabular-nums">
                    <span
                      className="text-white font-semibold"
                      title={`Wynik meczu: ${m.goals_for}:${m.goals_against}`}
                    >
                      {m.goals_for}:{m.goals_against}
                    </span>
                    <span
                      className="text-[11px] text-emerald-300/90 w-10 text-right"
                      title={`Indeks formy ${team.team_name} po tym meczu: ${m.form_index.toFixed(1)}`}
                    >
                      {m.form_index.toFixed(1)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function UpcomingMatchesSection({
  upcomingMatches,
  teamMap,
}: {
  upcomingMatches: UpcomingMatch[];
  teamMap: Map<string, TeamFormSummary>;
}) {
  const sortedUpcoming = useMemo(() => {
    return [...upcomingMatches]
      .sort((a, b) => new Date(a.kickoff_utc).getTime() - new Date(b.kickoff_utc).getTime())
      .slice(0, 9);
  }, [upcomingMatches]);

  if (sortedUpcoming.length === 0) {
    return null;
  }

  return (
    <section className="space-y-3">
      <div className="flex items-baseline justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-white">Nadchodzące mecze</h2>
          <p className="text-xs text-slate-400">
            Najbliższe spotkania w kalendarzu. Kolor indeksu odzwierciedla poziom formy (czerwony —
            niski, żółty — średni, zielony — wysoki).
          </p>
        </div>
       
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {sortedUpcoming.map((match) => {
          const homeTeam = teamMap.get(match.home_team_id);
          const awayTeam = teamMap.get(match.away_team_id);
          const homeForm = homeTeam?.current_form_index ?? null;
          const awayForm = awayTeam?.current_form_index ?? null;
          const homeTone = getFormScoreColor(homeForm);
          const awayTone = getFormScoreColor(awayForm);

          return (
            <div
              key={match.match_id}
              className="rounded-xl bg-slate-900/60 border border-white/10 p-3.5 space-y-2.5 hover:border-white/20 transition-colors"
            >
              <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                <span className="px-1.5 py-0.5 rounded bg-slate-950/80 border border-white/10 text-slate-300">
                  Kol. {match.round_label}
                </span>
                <span className="tabular-nums">
                  {match.kickoff_utc
                    ? new Date(match.kickoff_utc).toLocaleString("pl-PL", {
                        dateStyle: "short",
                        timeStyle: "short",
                      })
                    : "Termin wkrótce"}
                </span>
              </div>

              <div className="space-y-1.5 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {homeTeam?.badge ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={homeTeam.badge}
                        alt={match.home_team_name}
                        className="w-5 h-5 rounded-full object-contain bg-slate-950 p-0.5 border border-white/10 shrink-0"
                      />
                    ) : (
                      <div className="w-5 h-5 rounded-full bg-slate-800 border border-white/10 shrink-0" />
                    )}
                    <span className="font-medium text-slate-100 truncate">
                      {match.home_team_name}
                    </span>
                  </div>
                  <span
                    style={homeTone}
                    className="font-mono text-xs font-semibold px-2 py-0.5 rounded border shrink-0 tabular-nums"
                    title="Aktualny indeks formy"
                  >
                    {homeForm !== null ? homeForm.toFixed(1) : "—"}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {awayTeam?.badge ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={awayTeam.badge}
                        alt={match.away_team_name}
                        className="w-5 h-5 rounded-full object-contain bg-slate-950 p-0.5 border border-white/10 shrink-0"
                      />
                    ) : (
                      <div className="w-5 h-5 rounded-full bg-slate-800 border border-white/10 shrink-0" />
                    )}
                    <span className="font-medium text-slate-100 truncate">
                      {match.away_team_name}
                    </span>
                  </div>
                  <span
                    style={awayTone}
                    className="font-mono text-xs font-semibold px-2 py-0.5 rounded border shrink-0 tabular-nums"
                    title="Aktualny indeks formy"
                  >
                    {awayForm !== null ? awayForm.toFixed(1) : "—"}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export default function FormDashboard({ dataset }: FormDashboardProps) {
  const [view, setView] = useState<ViewMode>("form");
  const [query, setQuery] = useState("");
  const [expandedTeamId, setExpandedTeamId] = useState<string | null>(null);

  const enriched = useMemo(() => buildEnrichedRows(dataset), [dataset]);
  const sorted = useMemo(() => sortRowsByView(enriched, view), [enriched, view]);

  const teamMap = useMemo(() => {
    const map = new Map<string, TeamFormSummary>();
    for (const row of enriched) {
      map.set(row.team.team_id, row.team);
    }
    return map;
  }, [enriched]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return sorted;
    return sorted.filter((row) => row.team.team_name.toLowerCase().includes(q));
  }, [sorted, query]);

  const activeTab = VIEW_TABS.find((t) => t.id === view) ?? VIEW_TABS[0];

  const toggleTeam = (teamId: string) => {
    setExpandedTeamId((prev) => (prev === teamId ? null : teamId));
  };

  const renderMetricColumns = (row: EnrichedTeamRow) => {
    if (view === "home") {
      return (
        <>
          <td className="py-3 px-3 text-right font-mono text-xs text-slate-300 tabular-nums">
            {row.homeMatches}
          </td>
          <td className="py-3 px-3 text-right font-mono text-xs text-slate-300 tabular-nums">
            {row.homeWins}-{row.homeDraws}-{row.homeLosses}
          </td>
          <td className="py-3 px-3 text-right font-mono text-xs text-slate-300 tabular-nums">
            {row.homeGoalsFor}:{row.homeGoalsAgainst}
          </td>
          <td className="py-3 px-3 text-right font-mono text-xs font-semibold text-slate-100 tabular-nums">
            {row.homePoints}
          </td>
          <td className="py-3 px-3">
            <FormBar value={row.homeFormIndex} />
          </td>
        </>
      );
    }

    if (view === "away") {
      return (
        <>
          <td className="py-3 px-3 text-right font-mono text-xs text-slate-300 tabular-nums">
            {row.awayMatches}
          </td>
          <td className="py-3 px-3 text-right font-mono text-xs text-slate-300 tabular-nums">
            {row.awayWins}-{row.awayDraws}-{row.awayLosses}
          </td>
          <td className="py-3 px-3 text-right font-mono text-xs text-slate-300 tabular-nums">
            {row.awayGoalsFor}:{row.awayGoalsAgainst}
          </td>
          <td className="py-3 px-3 text-right font-mono text-xs font-semibold text-slate-100 tabular-nums">
            {row.awayPoints}
          </td>
          <td className="py-3 px-3">
            <FormBar value={row.awayFormIndex} />
          </td>
        </>
      );
    }

    return (
      <>
        <td className="py-3 px-3 text-right font-mono text-xs text-slate-300 tabular-nums">
          {row.team.played}
        </td>
        <td className="py-3 px-3 text-right font-mono text-xs text-slate-300 tabular-nums">
          {row.team.wins}-{row.team.draws}-{row.team.losses}
        </td>
        <td className="py-3 px-3 text-right font-mono text-xs text-slate-300 tabular-nums">
          {row.team.goals_for}:{row.team.goals_against}
        </td>
        <td className="py-3 px-3 text-right font-mono text-xs font-semibold text-slate-100 tabular-nums">
          {row.team.points}
        </td>
        <td className="py-3 px-3">
          <FormBar value={row.team.current_form_index} />
        </td>
      </>
    );
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        {/* Nagłówek */}
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-white/10 pb-6">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-full">
              <span>{dataset.league}</span>
              <span>•</span>
              <span>Sezon {dataset.season}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Ekstraklasa Form Tracker
            </h1>
            <p className="text-sm text-slate-400 max-w-2xl">
              Przegląd formy drużyn na bazie danych meczowych. Indeks formy (v1, EMA) to
              eksperymentalny wskaźnik trendu z ostatnich spotkań — przewidziany do dalszej
              kalibracji i rozbudowy.
            </p>
          </div>

          <div className="text-xs text-slate-400 space-y-1 md:text-right shrink-0">
            <div>
              Rozegrano:{" "}
              <span className="font-mono text-slate-200 tabular-nums">
                {dataset.finished_matches} / {dataset.total_matches}
              </span>{" "}
              meczów
            </div>
            <div>
              Aktualizacja:{" "}
              <span className="font-mono text-slate-300">
                {new Date(dataset.generated_at_utc).toLocaleString("pl-PL")}
              </span>
            </div>
          </div>
        </header>

        {/* Pasek przełączników i wyszukiwarki */}
        <section className="space-y-2.5">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="inline-flex flex-wrap gap-1.5 p-1 rounded-xl bg-slate-900 border border-white/10">
              {VIEW_TABS.map((tab) => {
                const active = tab.id === view;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setView(tab.id)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                      active
                        ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                        : "text-slate-400 hover:text-slate-200 border border-transparent"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Szukaj klubu..."
              className="w-full sm:w-60 px-3.5 py-2 rounded-xl bg-slate-900 border border-white/10 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500/50"
            />
          </div>

          <p className="text-xs text-slate-400">{activeTab.hint}</p>
        </section>

        {/* Tabela */}
        <section className="rounded-2xl border border-white/10 bg-slate-900/50 overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/10 bg-slate-900/90 text-[11px] uppercase tracking-wider text-slate-400">
                  <th className="py-3 px-3 w-12">#</th>
                  <th className="py-3 px-3">Klub</th>
                  <th className="py-3 px-3 text-center" title="Pozycja w tabeli punktowej">
                    Tab.
                  </th>
                  <th className="py-3 px-3 text-right">M</th>
                  <th className="py-3 px-3 text-right">Z-R-P</th>
                  <th className="py-3 px-3 text-right">Bramki</th>
                  <th className="py-3 px-3 text-right">Pkt</th>
                  <th className="py-3 px-3">
                    {view === "home" || view === "away" ? "Skuteczność (%)" : "Forma (v1)"}
                  </th>
                  <th className="py-3 px-3 text-right">Ostatnie 5</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-sm">
                {filtered.map((row, idx) => {
                  const delta = row.pointsRank - row.formRank;
                  const isExpanded = expandedTeamId === row.team.team_id;

                  return (
                    <Fragment key={row.team.team_id}>
                      <tr
                        onClick={() => toggleTeam(row.team.team_id)}
                        className={`hover:bg-white/[0.04] transition-colors cursor-pointer ${
                          isExpanded ? "bg-white/[0.04]" : ""
                        }`}
                      >
                        <td className="py-3 px-3 font-mono text-xs text-slate-400 tabular-nums">
                          {idx + 1}
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2.5">
                            {row.team.badge ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={row.team.badge}
                                alt={row.team.team_name}
                                className="w-6 h-6 rounded-full object-contain bg-slate-950 p-0.5 border border-white/10 shrink-0"
                              />
                            ) : (
                              <div className="w-6 h-6 rounded-full bg-slate-800 border border-white/10 shrink-0" />
                            )}
                            <span className="font-medium text-slate-100 whitespace-nowrap">
                              {row.team.team_name}
                            </span>
                            <span className="text-[11px] text-slate-500">
                              {isExpanded ? "▲" : "▼"}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-center font-mono text-xs tabular-nums">
                          <span className="text-slate-300">{row.pointsRank}.</span>
                          {view === "form" && delta !== 0 && (
                            <span
                              className={`ml-1.5 text-[11px] ${
                                delta > 0 ? "text-emerald-400" : "text-rose-400"
                              }`}
                              title="Różnica względem miejsca w tabeli punktowej"
                            >
                              {delta > 0 ? `+${delta}` : delta}
                            </span>
                          )}
                        </td>
                        {renderMetricColumns(row)}
                        <td
                          className="py-3 px-3"
                          onClick={(e) => {
                            e.stopPropagation();
                          }}
                        >
                          <div className="flex items-center justify-end gap-1">
                            {row.team.history.length > 0 ? (
                              row.team.history
                                .slice(-5)
                                .map((match) => (
                                  <OutcomePillWithTooltip
                                    key={`${row.team.team_id}-${match.match_id}`}
                                    match={match}
                                  />
                                ))
                            ) : (
                              <span className="text-xs text-slate-500">—</span>
                            )}
                          </div>
                        </td>
                      </tr>

                      {isExpanded && (
                        <tr>
                          <td colSpan={9} className="p-0">
                            <ExpandedClubCard
                              row={row}
                              upcomingMatches={dataset.upcoming_matches}
                            />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Nadchodzące mecze */}
        <UpcomingMatchesSection upcomingMatches={dataset.upcoming_matches} teamMap={teamMap} />
      </div>
    </div>
  );
}