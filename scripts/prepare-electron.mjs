// Monta electron-stage/standalone (servidor Next.js autocontido) para o electron-builder.
// Uso: node scripts/prepare-electron.mjs [--skip-build]
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const stage = path.join(root, "electron-stage");
const out = path.join(stage, "standalone");

function step(msg) {
  console.log(`\n▶ ${msg}`);
}

if (!process.argv.includes("--skip-build")) {
  step("npm run build");
  const res = spawnSync("npm run build", { stdio: "inherit", shell: true });
  if (res.status !== 0) process.exit(res.status ?? 1);
}

const standalone = path.join(root, ".next", "standalone");
if (!existsSync(path.join(standalone, "server.js"))) {
  console.error("✖ .next/standalone/server.js não existe. Confira output: \"standalone\" no next.config.ts.");
  process.exit(1);
}

step("Copiando .next/standalone, .next/static e public/");
rmSync(stage, { recursive: true, force: true });
cpSync(standalone, out, { recursive: true, dereference: true });
cpSync(path.join(root, ".next", "static"), path.join(out, ".next", "static"), { recursive: true });
cpSync(path.join(root, "public"), path.join(out, "public"), { recursive: true });
cpSync(path.join(root, "build", "icon.ico"), path.join(stage, "icon.ico"));

/**
 * Copia um pacote e suas dependências (incluindo opcionais instaladas, como
 * @libsql/win32-x64-msvc) — o tracer do Next às vezes omite binários de plataforma.
 */
function copyPackageTree(name, seen = new Set()) {
  if (seen.has(name)) return;
  seen.add(name);
  const src = path.join(root, "node_modules", name);
  if (!existsSync(src)) return;
  cpSync(src, path.join(out, "node_modules", name), { recursive: true, dereference: true, force: true });
  const pkg = JSON.parse(readFileSync(path.join(src, "package.json"), "utf8"));
  for (const dep of Object.keys({ ...pkg.dependencies, ...pkg.optionalDependencies })) copyPackageTree(dep, seen);
}

step("Copiando @libsql/*, libsql e unpdf com dependências");
const seen = new Set();
for (const name of readdirSync(path.join(root, "node_modules", "@libsql"))) copyPackageTree(`@libsql/${name}`, seen);
copyPackageTree("unpdf", seen);
console.log(`  ${seen.size} pacotes verificados`);

step("Removendo segredos e bancos locais do bundle");
const removed = [];
function scrub(dir) {
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) {
      if (entry === "data" && dir === out) {
        rmSync(full, { recursive: true, force: true });
        removed.push(path.relative(root, full));
      } else scrub(full);
    } else if (/^\.env(\..*)?$/.test(entry) || /\.db(-wal|-shm|-journal)?$/.test(entry)) {
      rmSync(full, { force: true });
      removed.push(path.relative(root, full));
    }
  }
}
scrub(out);
console.log(removed.length ? removed.map((r) => `  - ${r}`).join("\n") : "  nada a remover");

// Garantia final: a chave do .env.local (se existir) não pode aparecer em nenhum arquivo do bundle.
const envLocal = path.join(root, ".env.local");
if (existsSync(envLocal)) {
  const secrets = readFileSync(envLocal, "utf8")
    .split(/\r?\n/)
    .map((l) => /^\s*(GEMINI_API_KEY|DATABASE_AUTH_TOKEN)\s*=\s*"?([^"\s]+)"?/.exec(l)?.[2])
    .filter((v) => v && v.length >= 12);
  if (secrets.length) {
    step("Verificando que nenhum segredo do .env.local está no bundle");
    const hits = [];
    const scan = (dir) => {
      for (const entry of readdirSync(dir)) {
        const full = path.join(dir, entry);
        const st = statSync(full);
        if (st.isDirectory()) scan(full);
        else if (st.size < 50 * 1024 * 1024) {
          const content = readFileSync(full, "latin1");
          if (secrets.some((s) => content.includes(s))) hits.push(path.relative(root, full));
        }
      }
    };
    scan(out);
    if (hits.length) {
      console.error(`✖ Segredo encontrado em:\n${hits.join("\n")}`);
      process.exit(1);
    }
    console.log("  ok: nenhum segredo encontrado");
  }
}

console.log(`\n✔ Bundle pronto em ${path.relative(root, out)}`);
