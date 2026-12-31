"use client";

import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { AnimatedAmount } from "@/components/common/animated-amount";
import { CategoryIcon } from "@/components/common/category-icon";
import { DataReady } from "@/components/common/data-ready";
import { HideAmountsButton } from "@/components/common/hide-amounts-button";
import { Page } from "@/components/layout/page";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAppData } from "@/hooks/use-app-data";
import { buildSavingsReport, getPeriod, netSavings, type GoalProgress } from "@/services/finance";
import type { SavingsGoal, SavingsKind } from "@/types";
import { GoalFormSheet } from "./goal-form-sheet";
import { GoalBar, GoalShare } from "./goal-progress";
import { GoalSheet } from "./goal-sheet";
import { MoveRow } from "./move-row";
import { MoveSheet } from "./move-sheet";

type View =
  | { type: "goal"; goalId: string }
  | { type: "form"; goal: SavingsGoal | null }
  | { type: "move"; goalId: string | null; kind: SavingsKind };

const LATEST = 5;

function GoalRow({ progress, onOpen }: { progress: GoalProgress; onOpen: () => void }) {
  const { money } = useAppData();
  const { goal, saved } = progress;
  return (
    <button
      type="button"
      onClick={onOpen}
      className="focus-ring flex w-full items-start gap-3 rounded-xl px-2 py-4 text-left transition-colors hover:bg-accent"
    >
      <CategoryIcon category={goal} />
      {goal.target === null ? (
        <span className="flex min-w-0 flex-1 items-baseline justify-between gap-3 self-center">
          <span className="min-w-0 truncate font-medium">{goal.name}</span>
          <span className="shrink-0 font-semibold tabular-nums">{money.format(saved)}</span>
        </span>
      ) : (
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-3">
            <span className="min-w-0 truncate font-medium">{goal.name}</span>
            <span className="shrink-0 font-semibold">
              <GoalShare progress={progress} />
            </span>
          </span>
          <GoalBar progress={progress} className="my-2" />
          <span className="block text-sm text-muted-foreground tabular-nums">
            {progress.reached ? "Objectif atteint : " : ""}
            {money.format(saved)} sur {money.format(goal.target)}
          </span>
        </span>
      )}
      <span className="sr-only">Ouvrir l&apos;objectif</span>
    </button>
  );
}

function Savings() {
  const { savingsGoals, savingsMoves, today, money } = useAppData();
  const [sheet, setSheet] = useState<{ key: number; open: boolean; view: View } | null>(null);
  const show = (view: View) => setSheet((current) => ({ key: (current?.key ?? 0) + 1, open: true, view }));
  const close = () => setSheet((current) => current && { ...current, open: false });

  const report = useMemo(() => buildSavingsReport(savingsGoals, savingsMoves), [savingsGoals, savingsMoves]);
  const month = useMemo(() => netSavings(savingsMoves, getPeriod("month", today)), [savingsMoves, today]);
  const latest = useMemo(
    () => [...savingsMoves].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt).slice(0, LATEST),
    [savingsMoves],
  );
  const names = useMemo(() => new Map(savingsGoals.map((goal) => [goal.id, goal.name])), [savingsGoals]);

  const view = sheet?.view;
  const opened = view?.type === "goal" ? report.goals.find(({ goal }) => goal.id === view.goalId) : undefined;

  return (
    <div className="space-y-10">
      <section aria-labelledby="total-epargne" className="rounded-2xl border bg-card px-5 py-6 sm:p-7">
        <div className="flex items-center text-sm text-muted-foreground">
          <h2 id="total-epargne" className="font-medium">
            Total mis de côté
          </h2>
          <HideAmountsButton />
        </div>
        <AnimatedAmount value={report.total} fit="2.5rem" className="mt-0.5 leading-tight font-bold tracking-tight" />
        <p className="mt-0.5 text-muted-foreground">
          {month ? `${money.signed(month)} ce mois-ci` : report.total ? "Rien de plus ce mois-ci" : "Commence petit : même 500 francs comptent."}
        </p>
        <div className="mt-6 flex flex-wrap gap-2.5">
          <Button variant="brand" size="xl" className="flex-1" onClick={() => show({ type: "move", goalId: null, kind: "deposit" })}>
            Mettre de côté
          </Button>
          {report.total > 0 && (
            <Button
              variant="secondary"
              size="xl"
              className="text-base font-semibold max-[22rem]:grow"
              onClick={() => show({ type: "move", goalId: null, kind: "withdrawal" })}
            >
              Retirer
            </Button>
          )}
        </div>
      </section>

      <section aria-labelledby="objectifs">
        <header className="mb-1 flex items-center justify-between gap-3">
          <h2 id="objectifs" className="text-[1.0625rem] font-bold tracking-tight">
            Mes objectifs
          </h2>
          {report.goals.length > 0 && (
            <Button variant="link" className="-mr-2 gap-1 px-2 font-semibold has-[>svg]:px-2" onClick={() => show({ type: "form", goal: null })}>
              <Plus aria-hidden strokeWidth={2.4} />
              Nouvel objectif
            </Button>
          )}
        </header>
        {report.goals.length > 0 ? (
          <ul className="-mx-2 space-y-1">
            {report.goals.map((progress) => (
              <li key={progress.goal.id}>
                <GoalRow progress={progress} onOpen={() => show({ type: "goal", goalId: progress.goal.id })} />
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-2 rounded-2xl border border-tint-line bg-tint p-5">
            <p className="text-foreground/80">Un téléphone, une moto, un imprévu : donne un but à ton épargne et vois-le se rapprocher.</p>
            <Button variant="secondary" className="mt-4 bg-background" onClick={() => show({ type: "form", goal: null })}>
              <Plus aria-hidden strokeWidth={2.4} />
              Créer un objectif
            </Button>
          </div>
        )}
      </section>

      {latest.length > 0 && (
        <section aria-labelledby="mouvements">
          <h2 id="mouvements" className="mb-1 text-[1.0625rem] font-bold tracking-tight">
            Derniers mouvements
          </h2>
          <ul className="-mx-2">
            {latest.map((move) => (
              <li key={move.id}>
                <button
                  type="button"
                  onClick={() => show({ type: "goal", goalId: move.goalId })}
                  className="focus-ring w-full rounded-xl px-2 text-left transition-colors hover:bg-accent"
                >
                  <MoveRow move={move} goalName={names.get(move.goalId)} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="text-sm text-muted-foreground">
        FLOUSS note ton épargne, il ne déplace pas ton argent : garde-le là où tu le ranges d&apos;habitude. Elle n&apos;est comptée ni
        comme une dépense ni comme un revenu.
      </p>

      {sheet && view?.type === "move" && (
        <MoveSheet key={sheet.key} kind={view.kind} goalId={view.goalId} open={sheet.open} onClose={close} />
      )}
      {sheet && view?.type === "form" && <GoalFormSheet key={sheet.key} goal={view.goal} open={sheet.open} onClose={close} />}
      {sheet && opened && (
        <GoalSheet
          key={sheet.key}
          progress={opened}
          open={sheet.open}
          onClose={close}
          onMove={(kind) => show({ type: "move", goalId: opened.goal.id, kind })}
          onEdit={() => show({ type: "form", goal: opened.goal })}
        />
      )}
    </div>
  );
}

export function SavingsPage() {
  return (
    <Page back title="Épargne" subtitle="Ce que tu gardes de côté." className="max-w-3xl">
      <DataReady
        fallback={
          <div className="space-y-6">
            <Skeleton className="h-52 rounded-2xl" />
            {Array.from({ length: 3 }, (_, i) => (
              <Skeleton key={i} className="h-14" />
            ))}
          </div>
        }
      >
        <Savings />
      </DataReady>
    </Page>
  );
}
