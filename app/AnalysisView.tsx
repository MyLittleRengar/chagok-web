"use client";
import { ForecastCard } from "./ForecastCard";
import { PatternCard } from "./PatternCard";
import { PivotTable } from "./PivotTable";
import { SankeyCard } from "./SankeyCard";
import { TreemapCard } from "./TreemapCard";
import { YearHeatmap } from "./YearHeatmap";
import { Cat, Stats, Tx, YM } from "./lib";
import { HealthCard } from "./HealthCard";
import { MemberCard } from "./MemberCard";

export function AnalysisView({
  ym,
  txs,
  stats,
  catMap,
  budgets,
}: {
  ym: YM;
  txs: Tx[];
  stats: Stats;
  catMap: Map<string, Cat>;
  budgets: Record<string, number>;
}) {
  return (
    <div className="fade-in space-y-4">
      <HealthCard totalBudget={budgets["total"] ?? 0} />
      <ForecastCard ym={ym} stats={stats} totalBudget={budgets["total"] ?? 0} />
      <MemberCard txs={txs} />
      <SankeyCard txs={txs} catMap={catMap} />
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <TreemapCard stats={stats} />
        <PatternCard ym={ym} txs={txs} stats={stats} />
      </div>
      <YearHeatmap initialYear={ym.y} />
      <PivotTable ym={ym} catMap={catMap} />
    </div>
  );
}