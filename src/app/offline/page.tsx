import type { Metadata } from "next";
import { OfflineRetry } from "@/components/legal/offline-retry";

export const metadata: Metadata = { title: "Sem conexão · EstudoPath" };

export default function OfflinePage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
      <svg viewBox="0 0 24 24" className="size-20 text-mute" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden="true">
        <path d="M2 2l20 20M8.5 16.4a5 5 0 0 1 7 0M5 12.9a10 10 0 0 1 5.2-2.8M19 12.9a10 10 0 0 0-2.3-1.6M2 8.8a15 15 0 0 1 4.2-2.6M22 8.8A15 15 0 0 0 11 5M12 20h.01" />
      </svg>
      <h1 className="text-2xl font-black text-ink">Você está offline</h1>
      <p className="text-soft">
        O EstudoPath precisa de internet para carregar suas trilhas e salvar o progresso. Verifique a conexão e tente
        novamente.
      </p>
      <OfflineRetry />
    </main>
  );
}
