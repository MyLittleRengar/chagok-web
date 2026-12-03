"use client";
import { useState } from "react";
import { Chip } from "./ui";
import { AnnualBudgetView } from "./AnnualBudgetView";
import { BudgetView } from "./BudgetView";
import { CardBillsView } from "./CardBillsView";
import { CashflowView } from "./CashflowView";
import { ChallengeView } from "./ChallengeView";
import { GoalLinks } from "./GoalLinks";
import { GoalsView } from "./GoalsView";
import { InstallmentsView } from "./InstallmentsView";
import { RecurringView } from "./RecurringView";
import { SettlementsView } from "./SettlementsView";
import { SimView } from "./SimView";
import { SubscriptionsView } from "./SubscriptionsView";
import { TaxView } from "./TaxView";
import type { BudgetCalc } from "./budget";
import { Cat, Stats, Tx, YM } from "./lib";

const SUBS = [
  { id: "budget", label: "예산" },
  { id: "annual", label: "연간 예산" },
  { id: "cashflow", label: "예정표" },
  { id: "goals", label: "저축 목표" },
  { id: "challenge", label: "챌린지" },
  { id: "recurring", label: "반복·구독" },
  { id: "subs", label: "구독 관리" },
  { id: "inst", label: "할부·대출" },
  { id: "cards", label: "카드 청구" },
  { id: "split", label: "정산" },
  { id: "tax", label: "연말정산" },
  { id: "sim", label: "시뮬레이터" },
] as const;

export function PlanView({
  cats,
  catMap,
  stats,
  ym,
  txs,
  budgets,
  calc,
  carryOn,
  onCarry,
  onBudgetSaved,
  onChanged,
}: {
  cats: Cat[];
  catMap: Map<string, Cat>;
  stats: Stats;
  ym: YM;
  txs: Tx[];
  budgets: Record<string, number>;
  calc: BudgetCalc;
  carryOn: boolean;
  onCarry: (v: boolean) => Promise<string | null>;
  onBudgetSaved: () => void;
  onChanged: () => void;
}) {
  const [sub, setSub] = useState<(typeof SUBS)[number]["id"]>("budget");
  const [goalsKey, setGoalsKey] = useState(0);
  const expCats = cats.filter((c) => c.kind !== "income");

  return (
    <div className="space-y-4">
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {SUBS.map((o) => (
          <Chip key={o.id} active={sub === o.id} onClick={() => setSub(o.id)}>
            {o.label}
          </Chip>
        ))}
      </div>

      {sub === "budget" && (
        <BudgetView
          cats={expCats}
          stats={stats}
          ym={ym}
          budgets={budgets}
          calc={calc}
          carryOn={carryOn}
          onCarry={onCarry}
          onSaved={onBudgetSaved}
        />
      )}
      {sub === "annual" && <AnnualBudgetView cats={expCats} />}
      {sub === "cashflow" && (
        <CashflowView ym={ym} stats={stats} txs={txs} totalBudget={calc.eff["total"] ?? 0} />
      )}
      {sub === "goals" && (
        <div className="space-y-4">
          <GoalLinks onChanged={() => setGoalsKey((k) => k + 1)} />
          <GoalsView key={goalsKey} />
        </div>
      )}
      {sub === "challenge" && <ChallengeView cats={expCats} />}
      {sub === "recurring" && (
        <RecurringView cats={cats} catMap={catMap} ym={ym} txs={txs} onChanged={onChanged} />
      )}
      {sub === "subs" && <SubscriptionsView catMap={catMap} />}
      {sub === "inst" && <InstallmentsView cats={expCats} onChanged={onChanged} />}
      {sub === "cards" && <CardBillsView />}
      {sub === "split" && <SettlementsView />}
      {sub === "tax" && <TaxView cats={expCats} />}
      {sub === "sim" && <SimView />}
    </div>
  );
}