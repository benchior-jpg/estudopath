import Link from "next/link";
import { ArrowLeft } from "lucide-react";

/** Layout das páginas institucionais (privacidade e termos). */
export function LegalPage({ title, updatedAt, children }: { title: string; updatedAt: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-8">
      <Link href="/" className="mb-4 inline-flex items-center gap-1 text-sm font-extrabold uppercase text-mute hover:text-info">
        <ArrowLeft className="size-4" /> Início
      </Link>
      <h1 className="text-3xl font-black text-ink">{title}</h1>
      <p className="mt-1 text-sm font-bold text-mute">Atualizado em {updatedAt}</p>
      <div className="mt-6 space-y-5 leading-relaxed text-ink-2 [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-black [&_h2]:text-ink [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1.5">
        {children}
      </div>
    </main>
  );
}
