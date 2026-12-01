"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, Sparkles, Trash2, Type } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { DuoButton } from "@/components/ui/duo-button";
import type { CourseSummary } from "@/lib/db/queries";

const SOURCE = {
  topic: { label: "Tema", icon: Type, className: "bg-info-soft text-info-edge" },
  pdf: { label: "PDF", icon: FileText, className: "bg-danger-soft text-danger-edge" },
  demo: { label: "Demo", icon: Sparkles, className: "bg-grape-soft text-grape-ink" },
} as const;

export function CourseCard({ course }: { course: CourseSummary }) {
  const router = useRouter();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const source = SOURCE[course.sourceType];
  const Icon = source.icon;
  const pct = course.totalLessons ? Math.round((course.completedLessons / course.totalLessons) * 100) : 0;
  const done = course.totalLessons > 0 && course.completedLessons === course.totalLessons;

  async function handleDelete() {
    setDeleting(true);
    setError(null);
    const res = await fetch(`/api/courses/${course.id}`, { method: "DELETE" });
    if (!res.ok) {
      const body = await res.json().catch(() => null);
      setError(body?.error ?? "Não foi possível excluir a trilha.");
      setDeleting(false);
      return;
    }
    setConfirmOpen(false);
    router.refresh();
  }

  return (
    <article className="rounded-2xl border-2 border-b-4 border-line bg-surface p-4">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <span className={`mb-2 inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-extrabold uppercase ${source.className}`}>
            <Icon className="size-3.5" /> {source.label}
          </span>
          <h2 className="truncate text-lg font-extrabold text-ink">{course.title}</h2>
          {course.sourceFileName && <p className="truncate text-xs text-mute">{course.sourceFileName}</p>}
          {course.description && <p className="mt-1 line-clamp-2 text-sm text-soft">{course.description}</p>}
        </div>
        <button
          type="button"
          onClick={() => setConfirmOpen(true)}
          className="rounded-xl p-2 text-mute transition-colors hover:bg-danger-soft hover:text-danger-edge"
          aria-label={`Excluir trilha ${course.title}`}
        >
          <Trash2 className="size-5" />
        </button>
      </div>

      <div className="mt-4 flex items-center gap-3">
        <div className="h-4 flex-1 overflow-hidden rounded-full bg-line">
          <div
            className={`h-full rounded-full transition-all ${done ? "bg-gold" : "bg-brand"}`}
            style={{ width: `${pct}%` }}
          />
        </div>
        <span className="text-sm font-extrabold tabular-nums text-mute">
          {course.completedLessons}/{course.totalLessons}
        </span>
      </div>

      <DuoButton className="mt-4 w-full" onClick={() => router.push(`/trilha/${course.id}`)}>
        {done ? "Revisitar" : course.completedLessons ? "Continuar" : "Começar"}
      </DuoButton>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="gap-4 rounded-2xl p-6">
          <DialogTitle className="text-xl font-extrabold text-ink">Excluir trilha?</DialogTitle>
          <DialogDescription className="text-base text-soft">
            &quot;{course.title}&quot; e todo o progresso dela serão apagados. Isso não pode ser desfeito.
          </DialogDescription>
          {error && <p className="text-sm font-bold text-danger-edge">{error}</p>}
          <div className="flex gap-3">
            <DuoButton variant="outline" className="flex-1" onClick={() => setConfirmOpen(false)} disabled={deleting}>
              Cancelar
            </DuoButton>
            <DuoButton variant="danger" className="flex-1" onClick={handleDelete} disabled={deleting}>
              {deleting ? "Excluindo..." : "Excluir"}
            </DuoButton>
          </div>
        </DialogContent>
      </Dialog>
    </article>
  );
}
