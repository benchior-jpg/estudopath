"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Upload } from "lucide-react";

/** Reimporta um .json gerado por "Exportar trilha". */
export function CourseImport() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(file: File) {
    setBusy(true);
    setError(null);
    try {
      let json: unknown;
      try {
        json = JSON.parse(await file.text());
      } catch {
        throw new Error("O arquivo não é um JSON válido.");
      }
      const res = await fetch("/api/courses/import", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(json),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error ?? "Falha ao importar a trilha.");
      router.push(`/trilha/${body.courseId}`);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha ao importar a trilha.");
      setBusy(false);
    } finally {
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="mt-4">
      <input
        ref={input}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
      />
      <button
        type="button"
        disabled={busy}
        onClick={() => input.current?.click()}
        className="flex w-full items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-line py-3 text-sm font-extrabold text-mute transition-colors hover:border-info hover:text-info disabled:opacity-60"
      >
        {busy ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
        Importar Trilha (.json)
      </button>
      {error && <p className="mt-2 whitespace-pre-line text-sm font-bold text-danger-edge">{error}</p>}
    </div>
  );
}
