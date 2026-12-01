import type { DuoButtonVariant } from "@/components/ui/duo-button";

/** Paleta por unidade (cicla). `node` = classes do nó da lição atual/acessível. */
export const UNIT_COLORS: {
  bg: string;
  border: string;
  node: string;
  ring: string;
  text: string;
  button: DuoButtonVariant;
}[] = [
  { bg: "bg-brand", border: "border-brand-edge", node: "bg-brand border-brand-edge", ring: "ring-brand/40", text: "text-brand", button: "primary" },
  { bg: "bg-info", border: "border-info-edge", node: "bg-info border-info-edge", ring: "ring-info/40", text: "text-info", button: "secondary" },
  { bg: "bg-grape", border: "border-grape-edge", node: "bg-grape border-grape-edge", ring: "ring-grape/40", text: "text-grape", button: "secondary" },
  { bg: "bg-streak", border: "border-streak-edge", node: "bg-streak border-streak-edge", ring: "ring-streak/40", text: "text-streak", button: "primary" },
];
