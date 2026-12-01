"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Bot, CheckCircle2, FileUp, Loader2, Sparkles, X, Zap } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DuoButton } from "@/components/ui/duo-button";
import { cn } from "@/lib/utils";

/** Limite rígido de upload (igual a MAX_PDF_BYTES no servidor; cobre também o envio multimodal). */
const MAX_BYTES = 10 * 1024 * 1024;

const SUGGESTIONS = ["Fotossíntese", "SQL básico", "Revolução Francesa", "Inglês para viagens", "Finanças pessoais"];

const LEVELS = [
  { value: "iniciante", label: "Iniciante" },
  { value: "intermediario", label: "Intermediário" },
  { value: "avancado", label: "Avançado" },
] as const;
type Level = (typeof LEVELS)[number]["value"];

type Inspection = {
  fileName: string;
  totalPages: number;
  isLikelyScanned: boolean;
  averageCharsPerPage: number;
  fromCache: boolean;
};

export type AiStatus = {
  configured: boolean;
  engine: "gemini" | "free";
  primaryModel: string;
  keyType: "vertex" | "studio" | "none";
};

const STEPS = {
  topic: ["Estruturando unidades e questões...", "Salvando trilha..."],
  pdf: ["Validando PDF...", "Estruturando unidades e questões...", "Salvando trilha..."],
  demo: ["Salvando trilha..."],
} as const;
type Mode = keyof typeof STEPS;

const inputClass =
  "h-12 w-full rounded-xl border-2 border-line bg-subtle px-4 text-base font-semibold text-ink outline-none transition-colors placeholder:font-normal placeholder:text-mute focus:border-info focus:bg-surface";

export function CourseCreator({ aiStatus }: { aiStatus: AiStatus }) {
  const router = useRouter();
  const [topic, setTopic] = useState("");
  const [goal, setGoal] = useState("");
  const [level, setLevel] = useState<Level>("iniciante");

  const [file, setFile] = useState<File | null>(null);
  const [inspection, setInspection] = useState<Inspection | null>(null);
  const [inspecting, setInspecting] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [startPage, setStartPage] = useState(1);
  const [endPage, setEndPage] = useState(1);
  const fileInput = useRef<HTMLInputElement>(null);

  const [running, setRunning] = useState<Mode | null>(null);
  const [step, setStep] = useState(0);
  const [error, setError] = useState<{ message: string; canUseDemo?: boolean; overloaded?: boolean } | null>(null);

  // Avança as etapas exibidas enquanto a única requisição de geração está em andamento.
  // A última etapa fica ativa até a resposta chegar.
  useEffect(() => {
    if (!running) return;
    const total = STEPS[running].length;
    const timer = setInterval(() => setStep((s) => Math.min(s + 1, total - 1)), running === "pdf" ? 4000 : 12000);
    return () => clearInterval(timer);
  }, [running]);

  async function inspect(f: File) {
    setError(null);
    setInspection(null);
    if (f.type !== "application/pdf" && !f.name.toLowerCase().endsWith(".pdf")) {
      setFile(null);
      setError({ message: "Envie um arquivo .pdf." });
      return;
    }
    if (f.size > MAX_BYTES) {
      setFile(null);
      setError({ message: `O PDF tem ${(f.size / 1024 / 1024).toFixed(1)} MB; o limite é 10 MB.` });
      return;
    }
    setFile(f);
    setInspecting(true);
    try {
      const form = new FormData();
      form.append("file", f);
      const res = await fetch("/api/pdf/inspect", { method: "POST", body: form });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error ?? "Não foi possível ler o PDF.");
      setInspection(body);
      setStartPage(1);
      setEndPage(body.totalPages);
    } catch (e) {
      setFile(null);
      setError({ message: e instanceof Error ? e.message : "Não foi possível ler o PDF." });
    } finally {
      setInspecting(false);
    }
  }

  async function generate(mode: Mode) {
    setError(null);
    setStep(0);
    setRunning(mode);
    try {
      let res: Response;
      if (mode === "pdf") {
        if (!file || !inspection) return;
        const form = new FormData();
        form.append("file", file);
        form.append("level", level);
        form.append("startPage", String(startPage));
        form.append("endPage", String(endPage));
        res = await fetch("/api/courses/generate", { method: "POST", body: form });
      } else {
        const body = mode === "demo" ? { mode } : { mode, topic, level, goal: goal || undefined };
        res = await fetch("/api/courses/generate", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        });
      }
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setError({
          message: body?.error ?? "Falha ao gerar a trilha.",
          canUseDemo: body?.canUseDemo,
          overloaded: res.status === 503 && aiStatus.configured,
        });
        return;
      }
      setStep(STEPS[mode].length - 1);
      router.push(`/trilha/${body.courseId}`);
      router.refresh();
    } catch {
      setError({ message: "Sem conexão com o servidor. Tente novamente." });
    } finally {
      setRunning(null);
    }
  }

  const rangeValid = inspection ? startPage >= 1 && endPage <= inspection.totalPages && startPage <= endPage : false;
  const busy = running !== null;

  return (
    <div className="rounded-2xl border-2 border-b-4 border-line bg-surface p-5">
      <div className="mb-4 flex items-center justify-between gap-2">
        <h2 className="text-xl font-black text-ink">Criar Nova Trilha</h2>
        <span
          className="flex items-center gap-1 rounded-lg bg-subtle px-2 py-0.5 text-xs font-bold text-soft"
          title={
            aiStatus.configured
              ? "Usando sua chave do Gemini"
              : "IA gratuita, sem chave. Uma chave do Gemini (opcional) melhora a qualidade e lê PDFs escaneados."
          }
        >
          <Bot className="size-3.5" />
          {aiStatus.configured ? aiStatus.primaryModel : "IA gratuita"}
        </span>
      </div>

      {busy ? (
        <LoadingSteps steps={STEPS[running]} current={step} />
      ) : (
        <Tabs defaultValue="topic" className="gap-4">
          <TabsList className="h-auto w-full rounded-xl bg-subtle p-1">
            <TabsTrigger value="topic" className="h-10 rounded-lg font-extrabold">
              Tema Livre
            </TabsTrigger>
            <TabsTrigger value="pdf" className="h-10 rounded-lg font-extrabold">
              Enviar PDF
            </TabsTrigger>
          </TabsList>

          <TabsContent value="topic" className="space-y-4">
            <Field label="Assunto">
              <input
                className={inputClass}
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Ex.: Fotossíntese, SQL básico, Revolução Francesa"
                maxLength={200}
              />
            </Field>
            <div className="flex flex-wrap gap-2" aria-label="Sugestões rápidas">
              {SUGGESTIONS.map((sug) => (
                <button
                  key={sug}
                  type="button"
                  onClick={() => setTopic(sug)}
                  className="rounded-full border-2 border-line px-3 py-1 text-sm font-bold text-soft transition-colors hover:border-info-line hover:bg-info-soft hover:text-info"
                >
                  {sug}
                </button>
              ))}
            </div>
            <LevelPicker value={level} onChange={setLevel} />
            <Field label="Objetivo (opcional)">
              <input
                className={inputClass}
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                placeholder='Ex.: "foco em prova", "casos práticos"'
                maxLength={300}
              />
            </Field>
            <DuoButton className="w-full" disabled={topic.trim().length < 2} onClick={() => generate("topic")}>
              Gerar Trilha
            </DuoButton>
          </TabsContent>

          <TabsContent value="pdf" className="space-y-4">
            {!file ? (
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  const f = e.dataTransfer.files[0];
                  if (f) void inspect(f);
                }}
                className={cn(
                  "flex w-full flex-col items-center gap-2 rounded-2xl border-2 border-dashed p-8 text-center transition-colors",
                  dragging ? "border-info bg-info-soft" : "border-line bg-subtle hover:border-info",
                )}
              >
                <FileUp className="size-10 text-info" />
                <span className="font-extrabold text-ink">Arraste o PDF aqui ou clique para escolher</span>
                <span className="text-sm text-mute">Até 10 MB</span>
              </button>
            ) : (
              <div className="rounded-2xl border-2 border-line p-4">
                <div className="flex items-center gap-3">
                  {inspecting ? (
                    <Loader2 className="size-6 shrink-0 animate-spin text-info" />
                  ) : (
                    <CheckCircle2 className="size-6 shrink-0 text-brand" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-extrabold text-ink">{file.name}</p>
                    <p className="flex flex-wrap items-center gap-2 text-sm text-soft">
                      {inspecting ? "Analisando páginas..." : inspection && `${inspection.totalPages} páginas`}
                      {inspection?.fromCache && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-info-soft px-1.5 py-0.5 text-xs font-extrabold text-info-edge">
                          <Zap className="size-3" /> Cache instantâneo
                        </span>
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setFile(null);
                      setInspection(null);
                    }}
                    className="rounded-lg p-1 text-mute hover:bg-subtle"
                    aria-label="Remover PDF"
                  >
                    <X className="size-5" />
                  </button>
                </div>

                {inspection?.isLikelyScanned && (
                  <p className="mt-3 flex gap-2 rounded-xl bg-streak-soft p-3 text-sm text-streak-ink">
                    <AlertTriangle className="size-5 shrink-0" />
                    {aiStatus.configured
                      ? "Este PDF parece escaneado (pouco texto selecionável). O arquivo inteiro será enviado à IA para leitura visual (multimodal), então o intervalo de páginas não se aplica e a qualidade pode variar."
                      : "Este PDF parece escaneado (imagem, sem texto selecionável). A IA gratuita só lê PDFs com texto; para este arquivo, cole uma chave gratuita do Gemini em Personalização → Chave de IA."}
                  </p>
                )}

                {inspection && !inspection.isLikelyScanned && (
                  <div className="mt-4 flex items-center gap-2 text-sm font-bold text-soft">
                    <span>De página</span>
                    <input
                      type="number"
                      min={1}
                      max={inspection.totalPages}
                      value={startPage}
                      onChange={(e) => setStartPage(Number(e.target.value))}
                      className={cn(inputClass, "h-10 w-20 px-2 text-center")}
                    />
                    <span>até</span>
                    <input
                      type="number"
                      min={1}
                      max={inspection.totalPages}
                      value={endPage}
                      onChange={(e) => setEndPage(Number(e.target.value))}
                      className={cn(inputClass, "h-10 w-20 px-2 text-center")}
                    />
                  </div>
                )}
                {inspection && !inspection.isLikelyScanned && !rangeValid && (
                  <p className="mt-2 text-sm font-bold text-danger-edge">
                    Intervalo inválido: use páginas entre 1 e {inspection.totalPages}.
                  </p>
                )}
              </div>
            )}
            <input
              ref={fileInput}
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void inspect(f);
                e.target.value = "";
              }}
            />
            <LevelPicker value={level} onChange={setLevel} />
            <DuoButton
              className="w-full"
              disabled={!inspection || inspecting || (!inspection.isLikelyScanned && !rangeValid)}
              onClick={() => generate("pdf")}
            >
              Gerar Trilha
            </DuoButton>
          </TabsContent>
        </Tabs>
      )}

      {error && (
        <div className="mt-4 rounded-xl border-2 border-danger-line bg-danger-soft p-3 text-sm font-bold text-danger-edge">
          {error.overloaded && <p className="mb-1 font-black uppercase">IA sobrecarregada (503)</p>}
          <p className="whitespace-pre-line">{error.message}</p>
          {error.canUseDemo && (
            <DuoButton variant="secondary" size="sm" className="mt-3 w-full" onClick={() => generate("demo")}>
              Carregar Trilha Demo
            </DuoButton>
          )}
        </div>
      )}

      {!busy && (
        <button
          type="button"
          onClick={() => generate("demo")}
          className="mt-4 flex w-full items-center justify-center gap-1.5 text-sm font-bold text-mute transition-colors hover:text-info"
        >
          <Sparkles className="size-4" /> Carregar Trilha Demo (Sem API Key)
        </button>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-extrabold text-ink">{label}</span>
      {children}
    </label>
  );
}

function LevelPicker({ value, onChange }: { value: Level; onChange: (v: Level) => void }) {
  return (
    <div>
      <span className="mb-1.5 block text-sm font-extrabold text-ink">Nível</span>
      <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Nível">
        {LEVELS.map((l) => (
          <button
            key={l.value}
            type="button"
            role="radio"
            aria-checked={value === l.value}
            onClick={() => onChange(l.value)}
            className={cn(
              "rounded-xl border-2 border-b-4 px-2 py-2 text-sm font-extrabold transition-colors",
              value === l.value
                ? "border-info-line bg-info-soft text-info"
                : "border-line text-soft hover:bg-subtle",
            )}
          >
            {l.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function LoadingSteps({ steps, current }: { steps: readonly string[]; current: number }) {
  return (
    <ol className="space-y-3 py-4" aria-live="polite">
      {steps.map((s, i) => (
        <li
          key={s}
          className={cn(
            "flex items-center gap-3 font-extrabold",
            i < current && "text-brand",
            i === current && "text-info",
            i > current && "text-line-strong",
          )}
        >
          {i < current ? (
            <CheckCircle2 className="size-6" />
          ) : i === current ? (
            <Loader2 className="size-6 animate-spin" />
          ) : (
            <span className="size-6 rounded-full border-2 border-current" />
          )}
          {s}
        </li>
      ))}
      <p className="pt-2 text-sm font-semibold text-mute">A geração com IA pode levar até 1–2 minutos.</p>
    </ol>
  );
}
