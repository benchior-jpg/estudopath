import { CheckCircle2, Trophy } from "lucide-react";
import type { DailyQuest } from "@/lib/gamification/quests";
import { cn } from "@/lib/utils";

const TIER = {
  leve: { label: "Leve", className: "bg-success-soft text-success-ink" },
  foco: { label: "Foco", className: "bg-info-soft text-info-edge" },
  mestre: { label: "Mestre", className: "bg-grape-soft text-grape-ink" },
} as const;

/** Painel das 3 missões do dia com barra de progresso. */
export function DailyQuests({ quests }: { quests: DailyQuest[] }) {
  const done = quests.filter((q) => q.completedAt).length;
  return (
    <section id="missoes" className="scroll-mt-24 rounded-2xl border-2 border-b-4 border-line bg-surface p-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-xl font-black text-ink">
          <Trophy className="size-6 text-gold" /> Missões Diárias
        </h2>
        <span className="text-sm font-extrabold text-mute">
          {done}/{quests.length}
        </span>
      </div>
      <ul className="space-y-3">
        {quests.map((q) => {
          const pct = Math.round((q.currentValue / q.targetValue) * 100);
          const tier = TIER[q.tier];
          return (
            <li key={q.id} className={cn("rounded-xl border-2 p-3", q.completedAt ? "border-gold bg-streak-soft" : "border-line")}>
              <div className="flex items-start gap-2">
                <span className={cn("rounded-md px-1.5 py-0.5 text-xs font-extrabold uppercase", tier.className)}>{tier.label}</span>
                <p className="flex-1 text-sm font-bold text-ink">{q.title}</p>
                {q.completedAt ? (
                  <CheckCircle2 className="size-5 shrink-0 text-gold-edge" aria-label="Concluída" />
                ) : (
                  <span className="shrink-0 text-xs font-extrabold text-gold-edge">+{q.xpReward} XP</span>
                )}
              </div>
              <div className="mt-2 flex items-center gap-2">
                <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-line">
                  <div className="h-full rounded-full bg-gold transition-all" style={{ width: `${pct}%` }} />
                </div>
                <span className="text-xs font-extrabold tabular-nums text-soft">
                  {q.currentValue}/{q.targetValue}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
