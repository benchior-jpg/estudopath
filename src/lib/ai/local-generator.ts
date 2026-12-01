/**
 * Gerador local, sem IA e sem chave: monta a trilha a partir de um texto real
 * (artigo da Wikipédia para temas, texto extraído para PDFs). Toda questão sai de
 * uma frase do material; nada é inventado. Último recurso da cadeia de geração.
 */
import { type GeneratedCourse, GeneratedCourseSchema, type GeneratedQuestion } from "./schemas";

export class LocalGenerationError extends Error {}

type Sentence = { text: string; page: number | null; key: string };
type Lesson = GeneratedCourse["units"][number]["lessons"][number];

const STOPWORDS = new Set(
  `a à às ao aos as o os um uma uns umas de do da dos das dum duma em no na nos nas num numa por pelo pela pelos pelas
  para pra com sem sob sobre entre até após ante desde contra e ou mas nem que se como quando onde porque pois porém
  também já não sim mais menos muito muita muitos muitas pouco pouca seu sua seus suas meu minha teu tua nosso nossa
  ele ela eles elas isso isto aquilo esse essa esses essas este esta estes estas aquele aquela aqueles aquelas lhe lhes
  ser são foi foram era eram será serão sendo sido estar está estão estava estavam ter tem têm tinha tinham teve haver
  há havia houve fazer faz fez pode podem podia deve devem cada todo toda todos todas outro outra outros outras qual
  quais quem cujo cuja mesmo mesma tanto tanta tal tais apenas ainda assim então depois antes durante enquanto sempre
  nunca vez vezes parte forma maior menor grande grandes primeiro primeira segundo segunda além através embora sobretudo
  geralmente principalmente exemplo exemplos chamado chamada chamados chamadas conhecido conhecida possui possuem
  existe existem alguns algumas algum alguma diversos diversas vários várias próprio própria nesse nessa neste nesta
  desse dessa deste desta dele dela deles delas aqui ali sua the and of`.split(/\s+/),
);

const WORD = /\p{L}[\p{L}\p{N}-]*/gu;

/** Gerador pseudoaleatório determinístico (mesmo texto → mesma trilha). */
function rng(seedText: string) {
  let seed = 2166136261;
  for (let i = 0; i < seedText.length; i++) seed = Math.imul(seed ^ seedText.charCodeAt(i), 16777619);
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(items: T[], rand: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const lower = (s: string) => s.toLocaleLowerCase("pt-BR");
const capitalize = (s: string) => s.charAt(0).toLocaleUpperCase("pt-BR") + s.slice(1);

function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max / 2))}…`;
}

function escapeRegex(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Troca a primeira ocorrência da palavra inteira `word` em `text`. */
function replaceWord(text: string, word: string, by: string): string {
  return text.replace(new RegExp(`(?<![\\p{L}\\p{N}])${escapeRegex(word)}(?![\\p{L}\\p{N}])`, "u"), by);
}

/** Separa o texto em frases, guardando a página dos marcadores [Página X]. */
function splitSentences(text: string): { text: string; page: number | null }[] {
  const out: { text: string; page: number | null }[] = [];
  const blocks = text.split(/(?=\[Página \d+\])/);
  for (const block of blocks) {
    const page = Number(block.match(/^\[Página (\d+)\]/)?.[1]) || null;
    const body = block
      .replace(/^\[Página \d+\]/, "")
      .split("\n")
      .filter((line) => !/^\s*=+.*=+\s*$/.test(line) && line.trim().length >= 30)
      .join(" ")
      .replace(/\s+/g, " ");
    for (const raw of body.split(/(?<=[.!?])\s+(?=[A-ZÀ-Ý0-9"“(])/u)) {
      const s = raw.trim();
      const letters = s.replace(/[^\p{L}]/gu, "").length;
      if (s.length < 45 || s.length > 230 || letters < s.length * 0.6) continue;
      if (!/[.!?]$/.test(s)) continue;
      out.push({ text: s, page });
    }
  }
  return out;
}

/** Pontua as palavras-chave do material: frequentes, longas e fora da lista de palavras vazias. */
function keywordScores(sentences: { text: string }[], titleWords: Set<string>): Map<string, number> {
  const scores = new Map<string, number>();
  for (const { text } of sentences) {
    for (const word of text.match(WORD) ?? []) {
      const w = lower(word);
      if (w.length < 5 || STOPWORDS.has(w) || /-$/.test(w)) continue;
      scores.set(w, (scores.get(w) ?? 0) + 1 + Math.min(w.length, 12) / 12);
    }
  }
  // O próprio tema aparece em tudo; vira resposta óbvia demais.
  for (const w of titleWords) scores.delete(w);
  return scores;
}

function buildSentences(raw: { text: string; page: number | null }[], scores: Map<string, number>): Sentence[] {
  const result: Sentence[] = [];
  for (const s of raw) {
    let best: string | null = null;
    let bestScore = 0;
    for (const word of s.text.match(WORD) ?? []) {
      const score = scores.get(lower(word)) ?? 0;
      if (score > bestScore) {
        best = word;
        bestScore = score;
      }
    }
    if (best && bestScore >= 2) result.push({ ...s, key: best });
  }
  return result;
}

class Builder {
  constructor(
    private readonly pool: string[],
    private readonly rand: () => number,
  ) {}

  private ref(s: Sentence) {
    return s.page ? `Página ${s.page}` : null;
  }

  /** 3 palavras do material diferentes da resposta, de tamanho parecido e ausentes da frase. */
  distractors(answer: string, sentence: string, count = 3): string[] {
    const text = lower(sentence);
    const a = lower(answer);
    const candidates = this.pool.filter((w) => {
      const l = lower(w);
      return l !== a && !text.includes(l) && !l.includes(a) && !a.includes(l);
    });
    const near = candidates.filter((w) => Math.abs(w.length - a.length) <= 4);
    const picked = shuffle(near.length >= count ? near : candidates, this.rand).slice(0, count);
    const firstUpper = answer.charAt(0) !== lower(answer.charAt(0));
    return picked.map((w) => (firstUpper ? capitalize(w) : w));
  }

  cloze(s: Sentence): GeneratedQuestion {
    const options = shuffle([s.key, ...this.distractors(s.key, s.text)], this.rand);
    return {
      type: "cloze",
      prompt: "Complete a frase com o termo correto.",
      sentenceWithBlank: replaceWord(s.text, s.key, "___"),
      options,
      correctAnswer: s.key,
      explanation: `No material: "${s.text}"`,
      sourceReference: this.ref(s),
    };
  }

  /** Versão falsa da frase: a palavra-chave trocada por outro termo do material. */
  falsify(s: Sentence): string {
    const [other = "nenhum"] = this.distractors(s.key, s.text, 1);
    return replaceWord(s.text, s.key, other);
  }

  trueFalse(s: Sentence): GeneratedQuestion {
    const isTrue = this.rand() < 0.5;
    return {
      type: "true_false",
      prompt: isTrue ? s.text : this.falsify(s),
      correctAnswer: isTrue,
      explanation: isTrue
        ? `Verdadeiro. O material diz exatamente isso.`
        : `Falso. O correto é: "${s.text}"`,
      sourceReference: this.ref(s),
    };
  }

  multipleChoice(correct: Sentence, others: Sentence[]): GeneratedQuestion {
    const wrong = others.slice(0, 3).map((o) => truncate(this.falsify(o), 170));
    const right = truncate(correct.text, 170);
    const options = shuffle([right, ...wrong], this.rand);
    return {
      type: "multiple_choice",
      prompt: "Qual afirmação está de acordo com o material?",
      options,
      correctIndex: options.indexOf(right),
      explanation: `A frase correta aparece no material. As demais tiveram um termo trocado.`,
      sourceReference: this.ref(correct),
    };
  }

  orderSteps(run: Sentence[]): GeneratedQuestion {
    return {
      type: "order_steps",
      prompt: "Coloque os trechos na ordem em que aparecem no material.",
      itemsInCorrectOrder: run.map((s) => truncate(s.text, 110)),
      explanation: "O material apresenta essas ideias nesta sequência.",
      sourceReference: this.ref(run[0]),
    };
  }

  matchPairs(items: Sentence[]): GeneratedQuestion {
    return {
      type: "match_pairs",
      prompt: "Ligue cada termo ao trecho em que ele aparece.",
      pairs: items.map((s) => ({ left: s.key, right: blankSnippet(s.text, s.key) })),
      explanation: items.map((s) => `${s.key}: "${truncate(s.text, 90)}"`).join(" "),
      sourceReference: this.ref(items[0]),
    };
  }
}

/** Trecho curto (palavras inteiras) ao redor do termo, com o termo trocado por "___". */
function blankSnippet(text: string, key: string): string {
  const words = replaceWord(text, key, "___").split(" ");
  const at = words.findIndex((w) => w.includes("___"));
  let start = at;
  let end = at + 1;
  while (end - start < words.length) {
    const grown = words.slice(start > 0 ? start - 1 : start, end < words.length ? end + 1 : end).join(" ");
    if (grown.length > 72) break;
    if (start > 0) start--;
    if (end < words.length) end++;
  }
  return `${start > 0 ? "…" : ""}${words.slice(start, end).join(" ")}${end < words.length ? "…" : ""}`;
}

/** Pega `count` frases a partir de `start`, voltando ao início se faltar material. */
function take(list: Sentence[], start: number, count: number): Sentence[] {
  return Array.from({ length: count }, (_, i) => list[(start + i) % list.length]);
}

function distinctKeys(list: Sentence[], start: number, count: number): Sentence[] {
  const seen = new Set<string>();
  const out: Sentence[] = [];
  for (let i = 0; i < list.length && out.length < count; i++) {
    const s = list[(start + i) % list.length];
    if (seen.has(lower(s.key))) continue;
    seen.add(lower(s.key));
    out.push(s);
  }
  return out;
}

function topKeywords(list: Sentence[], n: number): string[] {
  const freq = new Map<string, number>();
  for (const s of list) freq.set(lower(s.key), (freq.get(lower(s.key)) ?? 0) + 1);
  return [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([w]) => capitalize(w));
}

type Section = { title: string | null; sentences: Sentence[] };

function buildLesson(b: Builder, list: Sentence[], start: number, perLesson: number, rand: () => number): Lesson {
  const chunk = take(list, start, perLesson);
  const matchItems = distinctKeys(list, start, 4);
  if (matchItems.length < 3) throw new LocalGenerationError("O material tem poucos termos diferentes para montar uma trilha.");
  const questions: GeneratedQuestion[] = shuffle(
    [b.cloze(chunk[0]), b.trueFalse(chunk[1]), b.multipleChoice(chunk[2], chunk.slice(3, 6))],
    rand,
  );
  questions.splice(2, 0, b.orderSteps(take(list, start + 3, 3)));
  questions.push(b.matchPairs(matchItems));
  const [k1, k2] = topKeywords(chunk, 2);
  return {
    title: k2 ? `${k1} e ${k2}` : k1,
    summary: `${truncate(chunk[0].text, 200)} ${truncate(chunk[1].text, 200)}`,
    questions,
  };
}

/** Monta unidades (2 ou 3 lições de 5 questões, uma de cada tipo) a partir das seções. */
function assembleCourse(params: { title: string; description: string; sections: Section[]; pool: string[] }) {
  const all = params.sections.flatMap((sec) => sec.sentences);
  if (all.length < 8 || params.pool.length < 8) {
    throw new LocalGenerationError("O material tem pouco texto aproveitável para montar uma trilha.");
  }
  const rand = rng(params.title + all.length);
  const b = new Builder(params.pool, rand);

  const units: GeneratedCourse["units"] = params.sections.map((section, u) => {
    // Seções curtas pegam frases emprestadas do material todo.
    const list = section.sentences.length >= 6 ? section.sentences : take(all, u * 6, 6);
    const lessonsPerUnit = list.length >= 18 ? 3 : 2;
    const perLesson = Math.max(6, Math.floor(list.length / lessonsPerUnit));
    const lessons = Array.from({ length: lessonsPerUnit }, (_, l) => buildLesson(b, list, l * perLesson, perLesson, rand));
    const [main] = topKeywords(list, 1);
    return {
      title: section.title ?? `Unidade ${u + 1}: ${main}`,
      description: `Conceitos de ${params.title} ligados a ${lower(topKeywords(list, 3).join(", "))}.`,
      lessons,
    };
  });

  const parsed = GeneratedCourseSchema.safeParse({ title: params.title, description: params.description, units });
  if (!parsed.success) throw new LocalGenerationError("Não foi possível montar a trilha com este material.");
  return parsed.data;
}

/** Trilha a partir de um texto corrido (artigo ou PDF): palavras-chave escolhidas por frequência. */
export function buildCourseFromText(params: { title: string; text: string; description: string }): GeneratedCourse {
  const raw = splitSentences(params.text);
  const titleWords = new Set((params.title.match(WORD) ?? []).map(lower));
  const scores = keywordScores(raw, titleWords);
  const sentences = buildSentences(raw, scores);
  const pool = [...scores.entries()].sort((a, b) => b[1] - a[1]).slice(0, 120).map(([w]) => w);

  const unitCount = Math.max(2, Math.min(4, Math.floor(sentences.length / 18)));
  const size = Math.ceil(sentences.length / unitCount);
  const sections = Array.from({ length: unitCount }, (_, u) => ({
    title: null,
    sentences: sentences.slice(u * size, (u + 1) * size),
  }));
  return assembleCourse({ title: params.title, description: params.description, sections, pool });
}

export type FactSheet = {
  title: string;
  description: string;
  units: { title: string; facts: { term: string; sentence: string }[] }[];
};

/**
 * Lê o resumo de fatos escrito pela IA gratuita (formato de linhas, tolerante a corte no fim):
 *   TITULO: ...  /  DESCRICAO: ...  /  UNIDADE: ...  /  termo | frase que contém o termo
 */
export function parseFactSheet(text: string, fallbackTitle: string): FactSheet {
  const sheet: FactSheet = { title: fallbackTitle, description: "", units: [] };
  const lines = text.replace(/\r/g, "").split("\n");
  if (!/[.!?]\s*$/.test(lines.at(-1) ?? "")) lines.pop(); // última linha possivelmente cortada
  for (const rawLine of lines) {
    const line = rawLine.replace(/^[\s*\-•\d.)]+/, "").replace(/\*\*/g, "").trim();
    const header = line.match(/^(TITULO|TÍTULO|DESCRICAO|DESCRIÇÃO|UNIDADE)\s*:\s*(.+)$/i);
    if (header) {
      const kind = header[1].toUpperCase();
      const value = header[2].trim().slice(0, 120);
      if (kind.startsWith("T")) sheet.title = value;
      else if (kind.startsWith("D")) sheet.description = value;
      else sheet.units.push({ title: value, facts: [] });
      continue;
    }
    const [term, ...rest] = line.split("|");
    const sentence = rest.join("|").trim();
    if (!term?.trim() || !sentence || !sheet.units.length) continue;
    sheet.units.at(-1)!.facts.push({ term: term.trim(), sentence });
  }
  sheet.units = sheet.units.filter((u) => u.facts.length >= 3).slice(0, 4);
  return sheet;
}

/** Trilha a partir dos fatos da IA: o termo indicado vira a resposta de cada questão. */
export function buildCourseFromFacts(sheet: FactSheet): GeneratedCourse {
  if (sheet.units.length < 2) throw new LocalGenerationError("A IA devolveu um resumo curto demais.");
  const sections: Section[] = sheet.units.map((unit) => ({
    title: unit.title,
    sentences: unit.facts
      .filter((f) => replaceWord(f.sentence, f.term, "___") !== f.sentence && f.term.length <= 40)
      .map((f) => ({ text: f.sentence, key: f.term, page: null })),
  }));
  const titleWords = new Set((sheet.title.match(WORD) ?? []).map(lower));
  const scores = keywordScores(
    sections.flatMap((sec) => sec.sentences),
    titleWords,
  );
  // Distratores preferidos: outros termos do resumo (mesma natureza da resposta).
  const terms = [...new Map(sections.flatMap((sec) => sec.sentences.map((x) => [lower(x.key), x.key] as const))).values()];
  const keywords = [...scores.entries()].sort((a, b) => b[1] - a[1]).map(([w]) => w);
  const pool = terms.length >= 8 ? terms : [...new Set([...terms, ...keywords])].slice(0, 120);
  return assembleCourse({
    title: sheet.title,
    description: sheet.description || `Trilha de estudos sobre ${sheet.title}.`,
    sections,
    pool,
  });
}

// ---------- Wikipédia (temas livres) ----------

const WIKI_API = "https://pt.wikipedia.org/w/api.php";
const WIKI_HEADERS = { "user-agent": "EstudoPath/1.0 (app educacional open-source)" };

async function wikiQuery(params: Record<string, string>): Promise<unknown> {
  const url = `${WIKI_API}?${new URLSearchParams({ format: "json", formatversion: "2", origin: "*", ...params })}`;
  const res = await fetch(url, { headers: WIKI_HEADERS, signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new LocalGenerationError("A Wikipédia não respondeu.");
  return res.json();
}

/** Busca o tema na Wikipédia em português e devolve o texto dos melhores artigos. */
export async function fetchTopicText(topic: string): Promise<{ title: string; text: string }> {
  let search: { query?: { search?: { title: string }[] } };
  try {
    search = (await wikiQuery({ action: "query", list: "search", srsearch: topic, srlimit: "3" })) as typeof search;
  } catch {
    throw new LocalGenerationError("Sem internet para buscar o tema. Conecte-se ou use a Trilha Demo.");
  }
  const titles = (search.query?.search ?? []).map((r) => r.title);
  if (titles.length === 0) throw new LocalGenerationError(`Não encontrei material sobre "${topic}". Tente outro nome para o tema.`);

  const pages = (await wikiQuery({
    action: "query",
    prop: "extracts",
    explaintext: "1",
    titles: titles.join("|"),
  })) as { query?: { pages?: { title: string; extract?: string }[] } };
  const byTitle = new Map((pages.query?.pages ?? []).map((p) => [p.title, p.extract ?? ""]));

  // Artigo principal primeiro; os seguintes só completam se ele for curto.
  let text = "";
  for (const title of titles) {
    const extract = (byTitle.get(title) ?? "").split(/\n==\s*(Ver também|Referências|Bibliografia|Ligações externas|Notas)\s*==/)[0];
    text += `\n${extract}`;
    if (text.length > 12_000) break;
  }
  return { title: titles[0], text };
}
