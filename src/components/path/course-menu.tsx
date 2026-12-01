import Link from "next/link";
import { FileDown, FileJson, MoreVertical, RotateCcw } from "lucide-react";

const item =
  "flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-extrabold text-ink transition-colors hover:bg-subtle";

/** Menu da trilha: revisão filtrada e exportação. `<details>` dispensa estado no cliente. */
export function CourseMenu({ courseId, dueReviews }: { courseId: number; dueReviews: number }) {
  return (
    <details className="group relative shrink-0">
      <summary
        className="flex cursor-pointer list-none items-center rounded-xl p-2 text-mute transition-colors hover:bg-subtle hover:text-soft [&::-webkit-details-marker]:hidden"
        aria-label="Menu da trilha"
      >
        <MoreVertical className="size-6" />
      </summary>
      <div className="absolute right-0 z-20 mt-1 w-64 rounded-2xl border-2 border-line bg-surface p-1.5 shadow-lg">
        <Link href={`/revisao?trilha=${courseId}`} className={item}>
          <RotateCcw className="size-4 text-info" />
          Revisar esta trilha
          {dueReviews > 0 && (
            <span className="ml-auto rounded-full bg-info px-2 text-xs text-white">{dueReviews}</span>
          )}
        </Link>
        <a href={`/api/courses/${courseId}/export?format=json`} download className={item}>
          <FileJson className="size-4 text-brand" /> Exportar trilha (.json)
        </a>
        <a href={`/api/courses/${courseId}/export?format=md`} download className={item}>
          <FileDown className="size-4 text-grape-ink" /> Resumo + gabarito (.md)
        </a>
      </div>
    </details>
  );
}
