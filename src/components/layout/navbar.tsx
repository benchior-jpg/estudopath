import Link from "next/link";
import { Flame, Heart, Sprout, Target, Zap } from "lucide-react";
import type { Settings, Stats } from "@/lib/db/queries";
import { QuickMute } from "./audio-prefs";
import { NavLinks } from "./nav-links";
import { SettingsDialog } from "./settings-dialog";
import { ThemeSwitcher } from "./theme-switcher";

export function Navbar({ stats, settings }: { stats: Stats; settings: Settings }) {
  const goalPct = Math.min(100, Math.round((stats.todayXp / Math.max(1, stats.dailyGoalXp)) * 100));

  return (
    <>
      <header className="safe-top sticky top-0 z-30 border-b-2 border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-5xl items-center gap-2 px-4 sm:gap-3">
          <Link href="/" className="flex shrink-0 items-center gap-2" aria-label="EstudoPath, início">
            <span className="flex size-9 items-center justify-center rounded-xl border-b-4 border-brand-edge bg-brand text-white">
              <Sprout className="size-5" strokeWidth={2.5} />
            </span>
            <span className="hidden text-xl font-black tracking-tight text-brand md:inline">EstudoPath</span>
          </Link>

          <NavLinks dueReviews={stats.dueReviews} className="ml-2 hidden lg:flex" />

          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <Stat icon={<Flame className="size-5 fill-streak text-streak" />} value={stats.streak} label="dias de ofensiva" color="text-streak" />
            <Stat icon={<Zap className="size-5 fill-gold text-gold" />} value={stats.xpTotal} label="XP total" color="text-gold-edge" />
            <Stat
              icon={<Heart className="size-5 fill-danger text-danger" />}
              value={`${stats.hearts}/${stats.maxHearts}`}
              label="corações"
              color="text-danger"
            />
            <div className="hidden w-28 xl:block" title={`Meta diária: ${stats.todayXp}/${stats.dailyGoalXp} XP`}>
              <div className="mb-1 flex items-center justify-between text-xs font-bold text-soft">
                <span className="flex items-center gap-1">
                  <Target className="size-3.5" /> Meta
                </span>
                <span>
                  {stats.todayXp}/{stats.dailyGoalXp}
                </span>
              </div>
              <div className="h-3 overflow-hidden rounded-full bg-line">
                <div className="h-full rounded-full bg-gold transition-all" style={{ width: `${goalPct}%` }} />
              </div>
            </div>
            <ThemeSwitcher className="hidden md:flex" />
            <QuickMute settings={settings} />
            <SettingsDialog settings={settings} />
          </div>
        </div>

        {/* Meta diária compacta em telas menores */}
        <div className="h-1.5 bg-line xl:hidden" title={`Meta diária: ${stats.todayXp}/${stats.dailyGoalXp} XP`}>
          <div className="h-full bg-gold transition-all" style={{ width: `${goalPct}%` }} />
        </div>
      </header>

      {/* Navegação inferior mobile-first (fora do header: backdrop-blur prenderia o `fixed`) */}
      <NavLinks
        dueReviews={stats.dueReviews}
        className="safe-bottom fixed inset-x-0 bottom-0 z-30 flex justify-around border-t-2 border-line bg-surface px-2 py-1.5 lg:hidden"
      />
    </>
  );
}

function Stat({ icon, value, label, color }: { icon: React.ReactNode; value: React.ReactNode; label: string; color: string }) {
  return (
    <div className={`flex items-center gap-1 font-extrabold ${color}`} title={label} aria-label={`${value} ${label}`}>
      {icon}
      <span className="tabular-nums">{value}</span>
    </div>
  );
}
