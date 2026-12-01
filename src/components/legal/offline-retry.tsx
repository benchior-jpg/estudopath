"use client";

import { useRouter } from "next/navigation";
import { DuoButton } from "@/components/ui/duo-button";

export function OfflineRetry() {
  const router = useRouter();
  return (
    <DuoButton size="lg" className="w-full" onClick={() => router.push("/")}>
      Tentar novamente
    </DuoButton>
  );
}
