"use client";
import { useState } from "react";
import { BudgetView } from "./BudgetView";
import { GoalsView } from "./GoalsView";
import { RecurringView } from "./RecurringView";
import { Cat, Stats } from "./lib";

const SUBS = [
  { id: "budget", label: "예산" },
  { id: "goals", label: "저축 목표" },
  { id: "recurring", label: "반복·구독" },
] as const;

export function PlanView({
  cats,
  catMap,
  stats,
  budgets,
  onBudgetSaved,
  onChanged,
}: {
  cats: Cat[];
  catMap: Map<string, Cat>;
  stats: Stats;
  budgets: Record<string, number>;
  onBudgetSaved: () => void;
  onChanged: () => void;
}) {
  const [sub, setSub] = useState<(typeof SUBS)[number]["id"]>("budget");

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 rounded-2xl bg-white p-1 ring-1 ring-black/5 sm:max-w-md dark:bg-neutral-900 dark:ring-white/10">
        {SUBS.map((s) => (
          <button
            key={s.id}
            onClick={() => setSub(s.id)}
            className={`h-10 rounded-xl text-sm font-semibold transition ${
              sub === s.id ? "bg-indigo-600 text-white" : "text-neutral-500"
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {sub === "budget" && (
        <BudgetView cats={cats.filter((c) => c.kind !== "income")} stats={stats} budgets={budgets} onSaved={onBudgetSaved} />
      )}
      {sub === "goals" && <GoalsView />}
      {sub === "recurring" && <RecurringView cats={cats} catMap={catMap} onChanged={onChanged} />}
    </div>
  );
}