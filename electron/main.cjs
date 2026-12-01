// Processo principal do EstudoPath desktop: sobe o servidor Next.js standalone numa
// porta livre de 127.0.0.1 com o Node embutido no Electron e abre a janela do app.
const { app, BrowserWindow, dialog, shell } = require("electron");
const { spawn, execFile } = require("node:child_process");
const fs = require("node:fs");
const http = require("node:http");
const net = require("node:net");
const path = require("node:path");

const STARTUP_TIMEOUT_MS = 30_000;

let serverProcess = null;
let mainWindow = null;
let splashWindow = null;
let logStream = null;
let quitting = false;

function resourcePath(...parts) {
  return app.isPackaged
    ? path.join(process.resourcesPath, ...parts)
    : path.join(__dirname, "..", "electron-stage", ...parts);
}

const iconPath = app.isPackaged
  ? path.join(process.resourcesPath, "icon.ico")
  : path.join(__dirname, "..", "build", "icon.ico");

function log(line) {
  logStream?.write(`[${new Date().toISOString()}] ${line}\n`);
}

function findFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

const SPLASH_HTML = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><style>
  html,body{margin:0;height:100%;background:#0f172a;color:#e2e8f0;font-family:"Segoe UI",system-ui,sans-serif;
    display:flex;align-items:center;justify-content:center;-webkit-user-select:none;user-select:none;overflow:hidden}
  .card{text-align:center}
  .logo{width:84px;height:84px;margin:0 auto 18px;border-radius:22px;background:#58cc02;display:flex;align-items:center;
    justify-content:center;box-shadow:0 0 60px rgba(88,204,2,.35),0 6px 0 #46a302}
  h1{margin:0;font-size:26px;font-weight:800;letter-spacing:-.02em;color:#f8fafc}
  p{margin:8px 0 22px;color:#94a3b8;font-size:14px}
  .bar{width:200px;height:6px;margin:0 auto;border-radius:99px;background:#1e293b;overflow:hidden}
  .bar i{display:block;width:40%;height:100%;border-radius:99px;background:linear-gradient(90deg,#10b981,#38bdf8);
    animation:slide 1.1s ease-in-out infinite}
  @keyframes slide{0%{transform:translateX(-100%)}100%{transform:translateX(250%)}}
  @media (prefers-reduced-motion:reduce){.bar i{animation:none;width:100%}}
</style></head><body><div class="card">
  <div class="logo"><svg width="52" height="52" viewBox="0 0 512 512" fill="none" stroke="#fff" stroke-width="34"
    stroke-linecap="round" stroke-linejoin="round"><path d="M256 392V236"/>
    <path d="M256 268c0-64-46-106-118-106 0 70 46 112 118 106z" fill="#fff"/>
    <path d="M256 236c0-72 50-120 128-120 0 78-50 126-128 120z" fill="#fff"/><path d="M168 392h176"/></svg></div>
  <h1>EstudoPath</h1><p>Preparando seu ambiente de estudos...</p><div class="bar"><i></i></div>
</div></body></html>`;

function createSplash() {
  splashWindow = new BrowserWindow({
    width: 420,
    height: 300,
    frame: false,
    resizable: false,
    movable: true,
    center: true,
    show: true,
    backgroundColor: "#0f172a",
    icon: iconPath,
    webPreferences: { contextIsolation: true, sandbox: true },
  });
  splashWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(SPLASH_HTML)}`);
}

function startServer(port, databaseUrl) {
  const serverDir = resourcePath("standalone");
  const serverJs = path.join(serverDir, "server.js");
  if (!fs.existsSync(serverJs)) throw new Error(`server.js não encontrado em ${serverDir}`);

  log(`Iniciando servidor em 127.0.0.1:${port} (${serverJs})`);
  serverProcess = spawn(process.execPath, [serverJs], {
    cwd: serverDir,
    windowsHide: true,
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: "1",
      PORT: String(port),
      HOSTNAME: "127.0.0.1",
      NODE_ENV: "production",
      NEXT_TELEMETRY_DISABLED: "1",
      DATABASE_URL: databaseUrl,
    },
  });
  serverProcess.stdout.on("data", (d) => logStream?.write(d));
  serverProcess.stderr.on("data", (d) => logStream?.write(d));
  serverProcess.on("exit", (code, signal) => {
    log(`Servidor encerrado (código ${code}, sinal ${signal})`);
    serverProcess = null;
    if (!quitting) {
      dialog.showErrorBox(
        "EstudoPath",
        `O servidor local parou inesperadamente.\n\nDetalhes em:\n${path.join(app.getPath("userData"), "estudopath.log")}`,
      );
      app.quit();
    }
  });
}

function ping(url) {
  return new Promise((resolve) => {
    const req = http.get(url, (res) => {
      res.resume();
      resolve(res.statusCode === 200);
    });
    req.on("error", () => resolve(false));
    req.setTimeout(3000, () => {
      req.destroy();
      resolve(false);
    });
  });
}

async function waitForServer(baseUrl) {
  const deadline = Date.now() + STARTUP_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (!serverProcess) return false;
    if (await ping(`${baseUrl}/api/ai/status`)) return true;
    await new Promise((r) => setTimeout(r, 300));
  }
  return false;
}

function createMainWindow(baseUrl) {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 920,
    minHeight: 640,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: "#0f172a",
    icon: iconPath,
    title: "EstudoPath",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  const isInternal = (url) => url.startsWith(`${baseUrl}/`) || url === baseUrl;
  const openOutside = (url) => {
    if (/^https?:\/\//i.test(url)) void shell.openExternal(url);
  };

  // target="_blank" e links externos abrem no navegador padrão.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (!isInternal(url)) openOutside(url);
    return { action: "deny" };
  });
  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (!isInternal(url)) {
      event.preventDefault();
      openOutside(url);
    }
  });

  mainWindow.once("ready-to-show", () => {
    mainWindow.show();
    splashWindow?.close();
    splashWindow = null;
  });
  mainWindow.on("closed", () => {
    mainWindow = null;
  });
  void mainWindow.loadURL(baseUrl);
}

/** Encerra o servidor filho; no Windows usa taskkill /T /F para não deixar processo zumbi. */
function stopServer() {
  const child = serverProcess;
  if (!child || child.exitCode !== null) return;
  serverProcess = null;
  log("Encerrando servidor");
  try {
    child.kill();
  } catch {
    /* já encerrado */
  }
  if (process.platform === "win32" && child.pid) {
    execFile("taskkill", ["/pid", String(child.pid), "/T", "/F"], { windowsHide: true }, () => {});
  }
}

async function boot() {
  const userData = app.getPath("userData");
  const dataDir = path.join(userData, "data");
  fs.mkdirSync(dataDir, { recursive: true });
  logStream = fs.createWriteStream(path.join(userData, "estudopath.log"), { flags: "a" });
  log(`EstudoPath ${app.getVersion()} iniciando`);

  const databaseUrl = "file:" + path.join(dataDir, "estudopath.db").replace(/\\/g, "/");
  createSplash();

  try {
    const port = await findFreePort();
    const baseUrl = `http://127.0.0.1:${port}`;
    startServer(port, databaseUrl);
    if (!(await waitForServer(baseUrl))) throw new Error("O servidor local não respondeu em 30 segundos.");
    log(`Servidor pronto em ${baseUrl}`);
    createMainWindow(baseUrl);
  } catch (error) {
    log(`Falha ao iniciar: ${error?.stack ?? error}`);
    quitting = true;
    stopServer();
    dialog.showErrorBox(
      "EstudoPath",
      `Não foi possível iniciar o EstudoPath.\n\n${error?.message ?? error}\n\nDetalhes em:\n${path.join(userData, "estudopath.log")}`,
    );
    app.quit();
  }
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(boot);

  app.on("before-quit", () => {
    quitting = true;
    stopServer();
  });

  // O splash só fecha depois que a janela principal existe, então isto é o fim do app.
  app.on("window-all-closed", () => {
    quitting = true;
    stopServer();
    app.quit();
  });

  process.on("exit", stopServer);
}
