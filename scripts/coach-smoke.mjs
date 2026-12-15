/**
 * Prueba de navegador del TALLER UNIFICADO de Crafting.
 *
 * Uso:
 *   node scripts/coach-smoke.mjs                      → producción (requiere build previo)
 *   node scripts/coach-smoke.mjs --dev                → desarrollo (Vite + Strict Mode)
 *   node scripts/coach-smoke.mjs --all                → ambos
 *   node scripts/coach-smoke.mjs --update-screenshots → además actualiza docs/screenshots/
 *
 * Arranca su propio servidor, en su propio puerto y con su propia base SQLite
 * temporal. No toca la base real ni ningún servidor que ya estuviera en marcha.
 *
 * COMPROBACIONES:
 *   1. Crafting abre con los dos caminos y sin banco técnico a la vista.
 *   2. Pieza normal → una única acción compatible.
 *   3. Pieza mágica incompleta → una única acción compatible.
 *   4. Pieza rara llena → parar, con motivo.
 *   5. Datos incompletos → pedir la evidencia que falta.
 *   6. «No sé qué necesita» solo decide cuando los datos lo justifican.
 *   7. Recorrido completo: recomendación → registro → antes/después.
 *   8. El banco avanzado arranca plegado y conserva su estado.
 *   9. Cambiar de modo no borra nada.
 *  10. Densidad: pocas palabras antes de desplegar detalles.
 *  11. Móvil 390×844: el mentor no tapa preguntas, botones ni el objeto.
 *  12. Teclado: se puede recorrer y el foco no cae en contenido oculto.
 *  13. Sin peticiones externas ni errores de consola relevantes.
 */
import { isGameArtUrl } from "./browserLaunch.mjs";
import { spawn, execSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  createSmokeTempDir,
  launchBrowser,
  productionServerCommand,
  removeSmokeTempDir,
  toolCommand,
} from "./browserLaunch.mjs";

const TEMP_ROOT = createSmokeTempDir("taller");
const REPO = fileURLToPath(new URL("..", import.meta.url));
const args = process.argv.slice(2);
const UPDATE_SCREENSHOTS = args.includes("--update-screenshots");
const modes = args.includes("--all") ? ["prod", "dev"] : args.includes("--dev") ? ["dev"] : ["prod"];

const SHOT_DIR = UPDATE_SCREENSHOTS ? join(REPO, "docs", "screenshots") : join(TEMP_ROOT, "capturas");
mkdirSync(SHOT_DIR, { recursive: true });

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const dbPathFor = (mode) => join(TEMP_ROOT, `${mode}.db`);
const basenameSeguro = (ruta) => ruta.split(/[\\/]/).pop();

async function waitForServer(base) {
  for (let i = 0; i < 120; i++) {
    try {
      const res = await fetch(`${base}/api/health`);
      if (res.ok) return true;
    } catch {
      /* aún no está listo */
    }
    await wait(500);
  }
  return false;
}

async function waitForFile(path, attempts = 50) {
  for (let index = 0; index < attempts; index += 1) {
    if (existsSync(path)) return true;
    await wait(100);
  }
  return false;
}

function startServer(mode, port) {
  const { command, args: cmdArgs, shell } =
    mode === "prod"
      ? productionServerCommand()
      : toolCommand("vite", [
          "--configLoader",
          "runner",
          "--port",
          String(port),
          "--strictPort",
        ]);
  const proc = spawn(command, cmdArgs, {
    cwd: REPO,
    env: {
      ...process.env,
      PORT: String(port),
      NODE_ENV: mode === "prod" ? "production" : "development",
      PUBLIC_DEPLOYMENT: "false",
      SECURE_COOKIES: "false",
      POE_NINJA_OFFLINE: "true",
      API_RATE_LIMIT_PER_MINUTE: "10000",
      WRITE_RATE_LIMIT_PER_MINUTE: "2000",
      GUIDANCE_RATE_LIMIT_PER_MINUTE: "1000",
      MENTOR_RATE_LIMIT_PER_MINUTE: "300",
      DATABASE_PATH: dbPathFor(mode),
    },
    shell,
    stdio: ["ignore", "pipe", "pipe"],
  });
  // Drenar ambos pipes evita que Vite o el servidor de producción se bloqueen
  // cuando el buffer del proceso hijo se llena. Conservamos solo una cola corta
  // para explicar un fallo de arranque sin inundar la salida del smoke.
  const recentOutput = [];
  const captureOutput = (stream) => (chunk) => {
    const lines = String(chunk)
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => `[${stream}] ${line}`);
    recentOutput.push(...lines);
    if (recentOutput.length > 30) recentOutput.splice(0, recentOutput.length - 30);
  };
  proc.stdout.on("data", captureOutput("stdout"));
  proc.stderr.on("data", captureOutput("stderr"));
  proc.smokeRecentOutput = recentOutput;
  return proc;
}

function stopServer(proc) {
  try {
    execSync(`taskkill /F /T /PID ${proc.pid}`, { stdio: "ignore" });
  } catch {
    try {
      proc.kill();
    } catch {
      /* ya detenido */
    }
  }
}

let failures = 0;
let total = 0;
const check = (name, ok) => {
  total += 1;
  console.log(`${ok ? "✅" : "❌"} ${name}`);
  if (!ok) failures += 1;
};

async function irA(page, area) {
  await page.getByTestId(`tab-${area}`).click();
  await page.waitForFunction(
    (a) =>
      document.querySelector(`[data-testid="tab-${a}"]`)?.getAttribute("data-state") === "active",
    area,
    { timeout: 10000 },
  );
}

const ESTADO_LIMPIO = { corrupted: false, mirrored: false, split: false, unidentified: false };
const mod = (id, text, affix, tags) => ({
  id,
  text,
  kind: "explicit",
  values: [],
  verified: true,
  affix,
  tags,
});

/** La ballesta real, tal como se copió del juego: una pieza de subida (nivel 24). */
const REAL_CROSSBOW_TEXT = readFileSync(
  join(REPO, "server", "fixtures", "phoenixCoreCrossbowAdvanced.es.txt"),
  "utf8",
);

/**
 * La misma ballesta a nivel alto para el recorrido largo. A una pieza de
 * subida el guía ya no le recomienda un Orbe exaltado (ver el paso 14b).
 */
const CROSSBOW_TEXT = REAL_CROSSBOW_TEXT.replace("Nivel 24,", "Nivel 64,").replace(
  "Nivel de objeto: 32",
  "Nivel de objeto: 72",
);
if (CROSSBOW_TEXT === REAL_CROSSBOW_TEXT) {
  throw new Error("la ballesta de prueba ya no declara nivel 24: revisa el smoke");
}

/** Segunda ballesta observada para que el Taller demuestre un reemplazo real. */
const ALTERNATE_CROSSBOW_TEXT = [
  "Clase de objeto: Ballestas",
  "Rareza: Raro",
  "Vigilia de ámbar",
  "Ballesta barnizada",
  "------------------------------",
  "Daño físico: 31-78",
  "Probabilidad de impacto crítico: 5.00%",
  "Ataques por segundo: 1.50",
  "-------------------------",
  "## Requiere: Nivel 64, 19 Fue, 19 Des",
  "## Nivel de objeto: 72",
  '{ Mod. de prefijo "afilado" (Grado: 6) — Daño, Físico, Ataque }',
  "Daño físico aumentado un 45(40-49)%",
  '{ Mod. de sufijo "de habilidad" (Grado: 5) — Atributo }',
  "+30(28-32) a la destreza",
].join("\n");

const TRANSMUTED_MACE_TEXT = [
  "Clase de objeto: Guantes",
  "Rareza: Mágico",
  "Guantes de cuero de victoria",
  "------------------",
  "Evasión: 45",
  "------------------",
  "## Nivel de objeto: 55",
  '{ Mod. de sufijo "de victoria" (Grado: 1) — Ataque }',
  "+25 a la precisión",
].join("\n");

// Cadena localizada basada en el objeto real que descubrió las regresiones de
// nombres mágicos, afijos sin nombre y transición Mágico → Raro.
const REAL_MAGIC_MACE_TEXT = [
  "Clase de objeto: Mazas a una mano",
  "Rareza: Mágico",
  "Maza de procesión  de victoria",
  "------------------------------",
  "Daño físico: 33-69",
  "Probabilidad de impacto crítico: 5.00%",
  "Ataques por segundo: 1.40",
  "-------------------------",
  "## Requiere: Nivel 54, 96 (unmet) Fue",
  "## Nivel de objeto: 64",
  '{ Mod. de prefijo "" (Grado: 4) — Ataque }',
  "+233(168-236) a la precisión",
  '{ Mod. de sufijo "de victoria" (Grado: 7) — Vida }',
  "Ganas 8(7-9) de vida por cada enemigo asesinado",
].join("\n");

const REAL_MACE_AFTER_REGAL_TEXT = [
  "Clase de objeto: Mazas a una mano",
  "Rareza: Raro",
  "Destructor de venganza",
  "Maza de procesión",
  "------------------------------",
  "Daño físico: 33-69",
  "Daño de fuego: 31-45 (fire)",
  "Probabilidad de impacto crítico: 5.00%",
  "Ataques por segundo: 1.40",
  "-------------------------",
  "## Requiere: Nivel 54, 96 (unmet) Fue",
  "## Nivel de objeto: 64",
  '{ Mod. de prefijo "certero" (Grado: 4) — Ataque }',
  "+233(168-236) a la precisión",
  '{ Mod. de sufijo "de victoria" (Grado: 7) — Vida }',
  "Ganas 8(7-9) de vida por cada enemigo asesinado",
  '{ Mod. de sufijo "de venganza" (Grado: 8) — Atributo }',
  "+12 a la fuerza",
].join("\n");

const REAL_MACE_AFTER_EXALTED_TEXT = [
  "Clase de objeto: Mazas a una mano",
  "Rareza: Raro",
  "Destructor de venganza",
  "Maza de procesión",
  "------------------------------",
  "Daño físico: 48-93",
  "Daño de fuego: 31-45 (fire)",
  "Probabilidad de impacto crítico: 5.00%",
  "Ataques por segundo: 1.40",
  "-------------------------",
  "## Requiere: Nivel 54, 96 (unmet) Fue",
  "## Nivel de objeto: 64",
  '{ Mod. de prefijo "certero" (Grado: 4) — Ataque }',
  "+233(168-236) a la precisión",
  '{ Mod. de prefijo "férreo" (Grado: 8) — Daño, Físico }',
  "Daño físico aumentado un 22(18-22)%",
  '{ Mod. de sufijo "de victoria" (Grado: 7) — Vida }',
  "Ganas 8(7-9) de vida por cada enemigo asesinado",
  '{ Mod. de sufijo "de venganza" (Grado: 8) — Atributo }',
  "+12 a la fuerza",
].join("\n");

/**
 * Perfil con una pieza de cada estado que el guía debe saber resolver, más la
 * ballesta real importada por la ruta normal de la API.
 */
async function seedProfile(request, base) {
  const demo = await (await request.get(`${base}/api/character/demo`)).json();
  const importada = await request.post(`${base}/api/import/item-text`, {
    data: { text: CROSSBOW_TEXT, patch: "0.5.4f" },
  });
  if (!importada.ok()) throw new Error(`no se pudo importar la ballesta: HTTP ${importada.status()}`);
  const ballesta = (await importada.json()).item;
  ballesta.id = "taller-ballesta";
  const alternativaResponse = await request.post(`${base}/api/import/item-text`, {
    data: { text: ALTERNATE_CROSSBOW_TEXT, patch: "0.5.4f" },
  });
  if (!alternativaResponse.ok()) {
    throw new Error(`no se pudo importar la segunda ballesta: HTTP ${alternativaResponse.status()}`);
  }
  const ballestaAlternativa = (await alternativaResponse.json()).item;
  ballestaAlternativa.id = "taller-ballesta-alternativa";
  const mazaResponse = await request.post(`${base}/api/import/item-text`, {
    data: { text: REAL_MAGIC_MACE_TEXT, patch: "0.5.4f" },
  });
  if (!mazaResponse.ok()) throw new Error(`no se pudo importar la maza: HTTP ${mazaResponse.status()}`);
  const mazaReal = (await mazaResponse.json()).item;
  mazaReal.id = "taller-maza-real";

  const profile = {
    ...demo.profile,
    id: "taller-smoke-perfil",
    items: [
      ballesta,
      ballestaAlternativa,
      mazaReal,
      {
        id: "taller-normal",
        name: "Guantes en bruto",
        baseType: "Guantes de cuero",
        itemClass: "Guantes",
        slot: "gloves",
        rarity: "normal",
        itemLevel: 55,
        modifiers: [],
        craftingState: { ...ESTADO_LIMPIO },
        sources: [],
      },
      {
        id: "taller-magico",
        name: "Anillo a medio hacer",
        baseType: "Anillo de zafiro",
        slot: "ring1",
        rarity: "magic",
        itemLevel: 60,
        modifiers: [mod("tm1", "+24% a la resistencia al frío", "suffix", ["Resistencias"])],
        craftingState: { ...ESTADO_LIMPIO },
        sources: [],
      },
      {
        id: "taller-lleno",
        name: "Coraza terminada",
        baseType: "Coraza de placas",
        slot: "body",
        rarity: "rare",
        itemLevel: 78,
        modifiers: [
          mod("tl1", "+110 a la vida máxima", "prefix", ["Vida"]),
          mod("tl2", "+240 a la armadura", "prefix", ["Defensa"]),
          mod("tl3", "+12% a la vida máxima", "prefix", ["Vida"]),
          mod("tl4", "+31% a la resistencia al fuego", "suffix", ["Resistencias"]),
          mod("tl5", "+28% a la resistencia al rayo", "suffix", ["Resistencias"]),
          mod("tl6", "+17% a la resistencia al caos", "suffix", ["Resistencias"]),
        ],
        craftingState: { ...ESTADO_LIMPIO },
        sources: [],
      },
      {
        id: "taller-incompleto",
        name: "Botas copiadas a medias",
        baseType: "Botas de malla",
        slot: "boots",
        rarity: "magic",
        itemLevel: 61,
        modifiers: [mod("ti1", "+18% a la velocidad de movimiento", "suffix", ["Velocidad"])],
        rawText: [
          "Clase de objeto: Botas",
          "Rareza: Mágico",
          "Botas copiadas a medias",
          "Botas de malla",
          "----------------",
          "## Nivel de objeto: 61",
          "+18% a la velocidad de movimiento",
        ].join("\n"),
        sources: [],
      },
    ],
  };

  const saved = await request.post(`${base}/api/character`, {
    data: { profile },
  });
  if (!saved.ok()) throw new Error(`no se pudo sembrar el personaje: HTTP ${saved.status()}`);
  return profile;
}

/** Deja seleccionada una pieza concreta en el guía. */
async function elegirPieza(page, itemId) {
  // El selector vive plegado para no competir con la recomendación.
  await page.evaluate(() => {
    document
      .querySelector('[data-testid="coach-piezas-importadas"]')
      ?.closest("details")
      ?.setAttribute("open", "true");
  });
  await page.getByTestId(`coach-elegir-${itemId}`).click();
  await page.waitForFunction(
    (id) =>
      document.querySelector(`[data-testid="coach-elegir-${id}"]`)?.getAttribute("data-active") ===
      "true",
    itemId,
    { timeout: 10000 },
  );
}

/** Elige la pieza indicada y avanza hasta la recomendación. */
async function abrirPieza(page, itemId, direccion = "damage") {
  await elegirPieza(page, itemId);
  await page.getByTestId("coach-eleccion").waitFor({ timeout: 10000 });
  await page.getByTestId(`coach-direccion-${direccion}`).click();
  await page.getByTestId("coach-sin-evidencia").waitFor({ timeout: 10000 });
  await page
    .getByTestId(direccion === "damage" ? "coach-focus-physical" : "coach-focus-maximum-life")
    .click();
  await page.getByTestId("coach-recomendacion").waitFor({ timeout: 10000 });
}

/** El mismo recorrido, empezando por lo que escribiría un jugador. */
async function abrirPiezaConObjetivo(page, itemId, objetivo) {
  await elegirPieza(page, itemId);
  await page.getByTestId("coach-eleccion").waitFor({ timeout: 10000 });
  await page.getByTestId("coach-objetivo-texto").fill(objetivo);
  await page.getByTestId("coach-interpretar-objetivo").click();
  await page.getByTestId("coach-recomendacion").waitFor({ timeout: 10000 });
}

/** ¿Se solapan dos rectángulos? */
function seSolapan(a, b) {
  if (!a || !b) return false;
  return !(a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom);
}

async function runFlow(mode, port) {
  const BASE = `http://localhost:${port}`;
  console.log(`\n=== TALLER DE CRAFTING — MODO ${mode.toUpperCase()} (${BASE}) ===`);
  const proc = startServer(mode, port);
  let browser;
  try {
    const serverReady = await waitForServer(BASE);
    check(`[${mode}] servidor responde /api/health`, serverReady);
    if (!serverReady && proc.smokeRecentOutput.length > 0) {
      console.error("   últimas líneas del servidor:", proc.smokeRecentOutput.join("\n   "));
    }
    const dbPath = dbPathFor(mode);
    check(
      `[${mode}] base SQLite temporal y aislada (${basenameSeguro(dbPath)})`,
      (await waitForFile(dbPath)) && dbPath.startsWith(TEMP_ROOT) && !dbPath.startsWith(REPO),
    );

    browser = await launchBrowser();
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    const page = await context.newPage();

    const externas = [];
    page.on("request", (req) => {
      const url = req.url();
      if (!url.startsWith(BASE) && !url.startsWith("data:") && !url.startsWith("blob:") && !isGameArtUrl(url)) {
        externas.push(`${req.resourceType()} ${url}`);
      }
    });
    const esFaviconAusente = (texto) => texto.includes("/favicon.ico");
    const erroresConsola = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") erroresConsola.push(msg.text() + " @ " + (msg.location()?.url ?? "?"));
    });
    page.on("pageerror", (err) => erroresConsola.push(String(err)));
    page.on("response", (res) => {
      if (res.status() >= 400) erroresConsola.push(`HTTP ${res.status()} ${res.url()}`);
    });

    // --- 1. Entrada sin personaje ----------------------------------------
    await page.goto(BASE, { waitUntil: "networkidle" });
    await irA(page, "crafting");
    await page.getByTestId("crafting-mode-chooser").waitFor({ timeout: 15000 });
    check(
      `[${mode}] Crafting abre con tres recorridos y el guía por defecto`,
      (await page.getByTestId("crafting-mode-academy").innerText()).includes(
        "Aprender crafting",
      ) &&
        (await page.getByTestId("crafting-mode-coach").innerText()).includes(
          "Ayuda en vivo",
        ) &&
        (await page.getByTestId("crafting-mode-laboratory").innerText()).includes(
          "Taller avanzado",
        ) &&
        (await page.getByTestId("crafting-mode-coach").getAttribute("data-active")) === "true",
    );
    check(
      `[${mode}] sin pieza, la única acción principal es pegar un objeto`,
      (await page.getByTestId("crafting-coach").getAttribute("data-phase")) === "empty" &&
        (await page.getByTestId("coach-pegar-objeto").isVisible()) &&
        (await page.getByTestId("crafting-workspace").count()) === 0,
    );
    await page.screenshot({ path: join(SHOT_DIR, `taller-inicio-${mode}.png`), fullPage: false });

    await page.getByTestId("crafting-mode-academy").click();
    await page.getByTestId("academia-crafting").waitFor({ timeout: 15000 });
    check(
      `[${mode}] la Academia básica sigue disponible desde el mismo sitio`,
      (await page.getByTestId("academia-crafting").getAttribute("data-stage")) === "intro",
    );
    await page.screenshot({ path: join(SHOT_DIR, `taller-academia-${mode}.png`), fullPage: false });
    await page.getByTestId("crafting-mode-coach").click();

    // El personaje cargado desde «Cargar ejemplo» no existe en la cuenta del
    // jugador. Puede enseñar el recorrido, pero jamás autorizar una moneda ni
    // pedir después un tooltip real imposible de obtener.
    await irA(page, "expediente");
    await page.getByRole("button", { name: "Cargar ejemplo" }).first().click();
    await page.getByText("Demo Gemling").first().waitFor({ timeout: 15000 });
    await irA(page, "crafting");
    await page.getByTestId("coach-objeto").waitFor({ timeout: 15000 });
    await page.getByTestId("coach-direccion-defence").click();
    await page.getByTestId("coach-focus-maximum-life").click();
    await page.getByTestId("coach-recomendacion").waitFor({ timeout: 10000 });
    check(
      `[${mode}] el personaje de ejemplo no autoriza gasto ni exige un resultado real`,
      (await page.getByTestId("coach-example-summary").isVisible()) &&
        (await page.getByTestId("coach-lo-hare").count()) === 0 &&
        (await page.getByTestId("coach-registro").count()) === 0 &&
        (await page.getByTestId("coach-probar-practica").isVisible()) &&
        (await page.getByTestId("coach-evaluacion-base").count()) === 0 &&
        (await page.getByTestId("coach-condicion-parada").count()) === 0 &&
        (await page.getByTestId("mentor-contextual-mensaje").innerText()).includes(
          "no existe en tu cuenta",
        ) &&
        !/moneda es legal|siguiente moneda|intento controlado/i.test(
          await page.getByTestId("mentor-contextual-mensaje").innerText(),
        ),
    );

    await page.getByTestId("coach-probar-practica").click();
    await page.getByTestId("coach-practice-summary").waitFor({ timeout: 15000 });
    check(
      `[${mode}] la pieza de práctica continúa siendo simulación sin gasto ni resultado`,
      (await page.getByTestId("coach-practice-summary").isVisible()) &&
        (await page.getByTestId("coach-lo-hare").count()) === 0 &&
        (await page.getByTestId("coach-registro").count()) === 0 &&
        (await page.getByTestId("coach-practice-return").isVisible()) &&
        (await page.getByTestId("mentor-contextual-mensaje").innerText()).includes(
          "pieza de práctica",
        ) &&
        !/aceptar riesgo|moneda es legal|intento controlado/i.test(
          await page.getByTestId("crafting-coach").innerText(),
        ),
    );
    await page.getByTestId("coach-practice-return").click();
    await page.getByTestId("coach-eleccion").waitFor({ timeout: 10000 });
    await page.getByTestId("coach-direccion-defence").click();
    await page.getByTestId("coach-focus-maximum-life").click();
    await page.getByTestId("coach-example-summary").waitFor({ timeout: 10000 });
    check(
      `[${mode}] volver desde práctica recupera el ejemplo sin habilitar gasto`,
      (await page.getByTestId("coach-example-summary").isVisible()) &&
        (await page.getByTestId("coach-lo-hare").count()) === 0 &&
        (await page.getByTestId("coach-registro").count()) === 0,
    );
    await page.getByTestId("coach-probar-practica").click();
    await page.getByTestId("coach-practice-summary").waitFor({ timeout: 15000 });
    await page.reload({ waitUntil: "networkidle" });
    await irA(page, "crafting");
    await page.getByTestId("crafting-coach").waitFor({ timeout: 10000 });
    const reloadedPracticeVisible = await page
      .getByTestId("coach-practice-summary")
      .isVisible()
      .catch(() => false);
    const reloadedExampleVisible = await page
      .getByTestId("coach-example-summary")
      .isVisible()
      .catch(() => false);
    const reloadedChoiceVisible = await page
      .getByTestId("coach-eleccion")
      .isVisible()
      .catch(() => false);
    const reloadedEmpty =
      (await page.getByTestId("crafting-coach").getAttribute("data-phase")) === "empty";
    check(
      `[${mode}] recargar desde práctica conserva la simulación o vuelve a un estado seguro`,
      (reloadedPracticeVisible || reloadedExampleVisible || reloadedChoiceVisible || reloadedEmpty) &&
        (await page.getByTestId("coach-lo-hare").count()) === 0 &&
        (await page.getByTestId("coach-registro").count()) === 0 &&
        !/aceptar riesgo|texto del objeto después del craft/i.test(
          await page.getByTestId("crafting-coach").innerText(),
        ),
    );

    // El ejemplo es deliberadamente temporal: tras comprobar la recarga lo
    // cargamos otra vez para recorrer el Taller avanzado desde su entrada real.
    await irA(page, "expediente");
    await page.getByRole("button", { name: "Cargar ejemplo" }).first().click();
    await page.getByText("Demo Gemling").first().waitFor({ timeout: 15000 });
    await irA(page, "crafting");
    await page.getByTestId("crafting-mode-laboratory").click();
    await page.getByRole("radio", { name: /Defensa/i }).click();
    await page.getByTestId("crafting-example-simulation-gate").waitFor({ timeout: 10000 });
    const simulatedRoutes = page
      .getByTestId("crafting-expert-blueprint")
      .getByRole("button", { name: "Solo demostración" });
    check(
      `[${mode}] el Taller avanzado conserva el plan demo pero no prepara una moneda`,
      (await page.getByTestId("crafting-example-simulation-gate").isVisible()) &&
        (await simulatedRoutes.count()) > 0 &&
        (await simulatedRoutes.first().isDisabled()) &&
        (await page.getByRole("button", { name: "Preparar este craft" }).count()) === 0 &&
        (await page.locator('[data-testid^="crafting-preflight-"]').count()) === 0 &&
        (await page.getByTestId("crafting-tool-panel-currency").isHidden()),
    );
    await page.reload({ waitUntil: "networkidle" });
    await irA(page, "crafting");
    await page
      .locator(
        '[data-testid="crafting-example-simulation-gate"], [data-testid="crafting-laboratory-needs-profile"], [data-testid="crafting-coach"][data-phase="empty"]',
      )
      .first()
      .waitFor({ timeout: 10000 });
    const reloadedLaboratoryGate = await page
      .getByTestId("crafting-example-simulation-gate")
      .isVisible()
      .catch(() => false);
    const reloadedLaboratoryEmpty = await page
      .getByTestId("crafting-laboratory-needs-profile")
      .isVisible()
      .catch(() => false);
    const reloadedCoachEmpty =
      (await page.getByTestId("crafting-coach").getAttribute("data-phase").catch(() => null)) ===
      "empty";
    check(
      `[${mode}] recargar el proyecto demo mantiene cerrada la ejecución real`,
      (reloadedLaboratoryGate || reloadedLaboratoryEmpty || reloadedCoachEmpty) &&
        (await page.getByRole("button", { name: "Preparar este craft" }).count()) === 0 &&
        (await page.locator('[data-testid^="crafting-preflight-"]').count()) === 0,
    );
    await page.getByTestId("crafting-mode-coach").click();

    // Una pieza copiada de la cuenta del jugador no puede convertir el perfil
    // de demostración en un expediente real ni heredar su build ficticia. La
    // entrada nace desde la práctica para cubrir exactamente el cambio de
    // contexto más peligroso: simulación → evidencia propia.
    const restoredDemo = await (await context.request.get(`${BASE}/api/character/demo`)).json();
    const savedDemo = await context.request.post(`${BASE}/api/character`, {
      data: { profile: restoredDemo.profile },
    });
    if (!savedDemo.ok()) {
      throw new Error(`no se pudo preparar la demo restaurada: HTTP ${savedDemo.status()}`);
    }
    await page.evaluate(
      (profileId) => localStorage.setItem("exile-copilot:characterId", profileId),
      restoredDemo.profile.id,
    );
    await page.reload({ waitUntil: "networkidle" });
    await irA(page, "expediente");
    await page.getByText("Demo Gemling").first().waitFor({ timeout: 15000 });
    await irA(page, "crafting");
    await page.getByTestId("coach-direccion-defence").click();
    await page.getByTestId("coach-focus-maximum-life").click();
    await page.getByTestId("coach-probar-practica").click();
    await page.getByTestId("coach-practice-summary").waitFor({ timeout: 15000 });
    await page.getByRole("button", { name: "Pegar mi propia pieza" }).click();
    const ownItemDialog = page.getByRole("dialog");
    await ownItemDialog.locator("#item-text").fill(CROSSBOW_TEXT);
    await ownItemDialog.getByRole("button", { name: "Analizar objeto" }).click();
    await ownItemDialog.waitFor({ state: "hidden", timeout: 15000 });
    await irA(page, "expediente");
    const ownProfileTitle = await page.locator("#expediente-titulo").innerText();
    const ownProfileEquipment = await page.getByTestId("equipment-grid").innerText();
    check(
      `[${mode}] una pieza propia pegada desde una demo restaurada abandona el perfil ficticio`,
      ownProfileTitle === "Personaje provisional" &&
        ownProfileEquipment.includes("Núcleo de fénix") &&
        !ownProfileEquipment.includes("Canción de condenación") &&
        !ownProfileEquipment.includes("Corona de vendaval"),
    );
    await page.reload({ waitUntil: "networkidle" });
    await irA(page, "expediente");
    check(
      `[${mode}] el expediente propio separado sobrevive sin equipo ficticio`,
      (await page.locator("#expediente-titulo").innerText()) === "Personaje provisional" &&
        (await page.getByTestId("equipment-grid").innerText()).includes("Núcleo de fénix") &&
        !(await page.getByTestId("equipment-grid").innerText()).includes("Canción de condenación"),
    );

    // --- 2. Con piezas reales --------------------------------------------
    const profile = await seedProfile(context.request, BASE);
    await page.evaluate((id) => localStorage.setItem("exile-copilot:characterId", id), profile.id);
    await page.reload({ waitUntil: "networkidle" });
    // El producto ya no inventa un presupuesto de 50 exaltados. Este recorrido
    // sí quiere probar comparaciones de coste, así que lo declara como lo haría
    // un jugador antes de entrar al Taller.
    await irA(page, "plan");
    const initialMarketContext = page.getByTestId("market-context-details");
    if ((await initialMarketContext.getAttribute("open")) === null) {
      await initialMarketContext.locator("summary").click();
    }
    await page.locator("#market-budget").fill("50");
    await irA(page, "crafting");
    await page.getByTestId("coach-objeto").waitFor({ timeout: 20000 });
    // Con una copia incompleta ya no se ofrece elegir objetivo (llevaba a un
    // callejón): la pieza de práctica está a la vista en el primer paso.
    await elegirPieza(page, "taller-incompleto");
    await page.getByTestId("coach-probar-practica").click();
    await page.getByTestId("coach-practice-summary").waitFor({ timeout: 15000 });
    await page.reload({ waitUntil: "networkidle" });
    await irA(page, "crafting");
    await page.getByTestId("coach-practice-summary").waitFor({ timeout: 10000 });
    check(
      `[${mode}] un expediente persistente recuerda que la pieza restaurada es práctica`,
      (await page.getByTestId("coach-practice-summary").isVisible()) &&
        (await page.getByTestId("coach-lo-hare").count()) === 0 &&
        !/aceptar riesgo|texto del objeto después del craft/i.test(
          await page.getByTestId("crafting-coach").innerText(),
        ),
    );
    await page.getByTestId("coach-practice-return").click();
    await page.getByTestId("coach-eleccion").waitFor({ timeout: 10000 });
    await elegirPieza(page, "taller-ballesta");
    await page.evaluate(() => {
      document
        .querySelector('[data-testid="coach-piezas-importadas"]')
        ?.closest("details")
        ?.removeAttribute("open");
    });
    await page.getByText("Trabajar con otra pieza", { exact: true }).click();
    const selectorPiezas = page.getByTestId("coach-piezas-importadas");
    check(
      `[${mode}] el selector muestra arte, nombre, base y rareza de cada pieza`,
      (await selectorPiezas.locator(".item-artwork").count()) === profile.items.length &&
        (await selectorPiezas.innerText()).includes(profile.items[0]?.baseType ?? "") &&
        /Normal|Mágico|Raro|Único|Moneda|Gema|Otro/.test(await selectorPiezas.innerText()),
    );
    await page.getByText("Trabajar con otra pieza", { exact: true }).click();

    // El tercer recorrido expone el motor experto como una secuencia guiada.
    await page.getByTestId("crafting-mode-laboratory").click();
    await page.getByTestId("crafting-laboratory-hint").waitFor({ timeout: 15000 });
    const laboratoryDiagnosis = page.getByTestId("crafting-diagnosis");
    check(
      `[${mode}] el Taller avanzado empieza con una sola pregunta, sin pasos ni opciones marcadas`,
      (await page.getByTestId("crafting-workspace").innerText()).includes("Taller avanzado") &&
        (await page.getByTestId("crafting-laboratory-tracker").count()) === 0 &&
        (await page.getByTestId("crafting-expert-blueprint").count()) === 0 &&
        (await page.getByTestId("crafting-laboratory-settings").count()) === 0 &&
        (await laboratoryDiagnosis.innerText()).includes("¿Qué quieres mejorar?") &&
        (await laboratoryDiagnosis.locator('[role="radio"][aria-checked="true"]').count()) === 0,
    );
    check(
      `[${mode}] la pieza se explica en una frase, sin contadores de huecos`,
      /^Es (raro|mágico|una pieza normal)/.test(
        await page.getByTestId("crafting-laboratory-reading").innerText(),
      ) && !/huecos? total/i.test(await laboratoryDiagnosis.innerText()),
    );
    const buildIntent = page.getByTestId("crafting-build-intent");
    check(
      `[${mode}] el plan avanzado señala una necesidad medible sin elegir por el jugador`,
      (await buildIntent.getAttribute("data-alignment")) === "choice-required" &&
        (await buildIntent.innerText()).includes("resistencias") &&
        (await page.getByTestId("crafting-use-build-intent-defence").isVisible()),
    );
    await page.getByRole("radio", { name: "Daño", exact: true }).click();
    check(
      `[${mode}] un objetivo contrario queda marcado para revisión`,
      (await page.getByTestId("crafting-build-intent").getAttribute("data-alignment")) === "conflict" &&
        (await page.getByTestId("crafting-build-intent").innerText()).includes("Revisa el objetivo") &&
        (await page.getByTestId("mentor-contextual-mensaje").innerText()).includes(
          "encaje por revisar",
        ),
    );
    const laboratoryAnswer = page.getByTestId("crafting-expert-blueprint");
    await laboratoryAnswer.waitFor({ timeout: 10000 });
    const laboratoryAnswerText = await page.getByTestId("crafting-answer").innerText();
    const laboratoryAnswerEvidence = {
      lista: (await laboratoryAnswer.getAttribute("data-status")) === "ready",
      moneda: (await laboratoryAnswer.getAttribute("data-answer")) !== "",
      instruccion: laboratoryAnswerText.includes("Dentro de PoE2:") &&
        laboratoryAnswerText.includes("Núcleo de fénix"),
      unSoloBoton:
        (await laboratoryAnswer.locator('[data-testid^="crafting-preflight-"]').count()) === 1 &&
        (await laboratoryAnswer.getByRole("button", { name: "Empezar", exact: true }).count()) === 1 &&
        (await page.getByRole("button", { name: "Preparar este craft" }).count()) === 0,
      empezarEsperaConfirmacion: await laboratoryAnswer
        .getByRole("button", { name: "Empezar", exact: true })
        .isDisabled(),
      sinSegundoPanel: await page.getByTestId("crafting-tool-panel-currency").isHidden(),
      paradaPuestaSola: (await page.getByTestId("crafting-stop-summary").innerText()).includes(
        "afijo",
      ),
      tresSalidas:
        (await page.getByTestId("crafting-project-branches").locator("article").count()) === 3,
      ajustesPlegados:
        (await page.getByTestId("crafting-protection-picker").isVisible()) === false &&
        (await page.getByTestId("crafting-success-criteria").isVisible()) === false &&
        (await page.getByTestId("crafting-base-workbench").isVisible()) === false,
    };
    const laboratoryAnswerOk = Object.values(laboratoryAnswerEvidence).every(Boolean);
    if (!laboratoryAnswerOk) console.log("[detalle respuesta del Taller]", laboratoryAnswerEvidence);
    check(
      `[${mode}] elegir objetivo da la moneda y qué hacer en PoE2 en la misma pantalla, con un solo botón`,
      laboratoryAnswerOk,
    );
    check(
      `[${mode}] el Taller no habla en jerga de auditoría`,
      !/contrato|intocable|pool|ruta verificable|acción conservadora|estructural|demostrad/i.test(
        await laboratoryDiagnosis.innerText(),
      ),
    );
    await page.getByTestId("crafting-compare-details").locator(":scope > summary").click();
    await page.getByTestId("crafting-base-workbench").waitFor({ timeout: 10000 });
    const baseWorkbenchText = await page.getByTestId("crafting-base-workbench").innerText();
    const baseComparableBy = await page
      .getByTestId("crafting-base-workbench")
      .getAttribute("data-comparable-by");
    const baseCandidateCount = await page.locator('[data-testid^="crafting-base-candidate-"]').count();
    check(
      `[${mode}] el proyecto compara bases sin inventar una mejor pieza`,
      /Comparar piezas/i.test(baseWorkbenchText) &&
        ["item-class", "slot"].includes(baseComparableBy) &&
        baseWorkbenchText.includes("No recalcula tu build") &&
        baseCandidateCount >= 1,
    );
    const observedDelta = page.getByTestId("crafting-base-delta-taller-ballesta-alternativa");
    const observedDeltaText = await observedDelta.innerText();
    const observedDeltaNormalized = observedDeltaText.toLocaleLowerCase("es");
    const observedDeltaEvidence = {
      dosBases: baseCandidateCount >= 2,
      visible: await observedDelta.isVisible(),
      perdida: observedDeltaNormalized.includes("no tiene (y la tuya sí)") &&
        observedDeltaNormalized.includes("velocidad de ataque aumentada"),
      ganancia: observedDeltaNormalized.includes("tiene (y la tuya no)") &&
        observedDeltaNormalized.includes("+30(28-32) a la destreza"),
      limite: baseWorkbenchText.includes("confírmalo dentro del juego") &&
        baseWorkbenchText.includes("No recalcula tu build"),
    };
    const observedDeltaOk = Object.values(observedDeltaEvidence).every(Boolean);
    if (!observedDeltaOk) console.log("[detalle comparación de bases]", observedDeltaEvidence);
    check(
      `[${mode}] comparar dos bases enseña qué se pierde y qué aparece sin recalcular la build`,
      observedDeltaOk,
    );
    check(
      `[${mode}] el objetivo se contrasta con evidencia local sin fingir un pool`,
      (await page.getByTestId("crafting-target-evidence").isVisible()) &&
        (await page.getByTestId("crafting-target-evidence").getAttribute("data-pool-coverage")) === "unavailable" &&
        (await page.getByTestId("crafting-target-evidence").innerText()).includes("Sin lista de modificadores") &&
        (await page.getByTestId("mentor-contextual-mensaje").innerText()).includes("sin pool autorizado"),
    );
    await page.getByTestId("crafting-stop-details").locator(":scope > summary").click();
    // La parada recomendada viene puesta; este recorrido la cambia por una línea exacta.
    await page.getByTestId("crafting-success-goal-toggle").click();
    await page.getByTestId("crafting-observed-targets").locator("summary").click();
    await page.getByTestId("crafting-use-observed-target-0").click();
    const exactTargets = page.getByTestId("crafting-exact-targets");
    await exactTargets.locator("input").first().fill("Daño físico aumentado un 81(65-84)%");
    await exactTargets.locator("select").first().selectOption("6");
    check(
      `[${mode}] un jugador experto puede partir de una línea observada y fijar grado 6 o mejor`,
      (await exactTargets.locator("input").first().inputValue()).includes("Daño físico") &&
        (await exactTargets.locator("select").first().inputValue()) === "6",
    );
    check(
      `[${mode}] el Mentor recibe el contrato avanzado completo y frena si ya se cumple`,
      (await page.getByTestId("mentor-contextual-titulo").innerText()).includes("Daño") &&
        (await page.getByTestId("mentor-contextual-mensaje").innerText()).includes(
          "1 condición de parada",
        ) &&
        (await page.getByTestId("mentor-contextual-mensaje").innerText()).includes(
          "no debes gastar",
        ),
    );
    await page.waitForFunction(
      () =>
        document
          .querySelector('[data-testid="crafting-expert-blueprint"]')
          ?.getAttribute("data-status") === "already-complete",
      undefined,
      { timeout: 10000 },
    );
    check(
      `[${mode}] si la pieza ya cumple la parada, el Taller frena otra inversión`,
      (await page.getByTestId("crafting-expert-blueprint").getAttribute("data-status")) === "already-complete" &&
        (await page.getByTestId("crafting-expert-blueprint").innerText()).includes("ya cumple lo que pediste") &&
        (await page.locator('[data-testid^="crafting-preflight-"]').count()) === 0 &&
        (await page.getByTestId("crafting-expert-blueprint").getByRole("button").count()) === 0,
    );
    check(
      `[${mode}] el plan enseña el tope de gasto y avisa de que se guarda solo`,
      (await page.getByTestId("crafting-project-saved").isVisible()) &&
        (await page.getByTestId("crafting-expert-blueprint").getAttribute("data-decision")) === "stop" &&
        (await page.getByTestId("crafting-expert-blueprint").innerText()).includes("Tope · 50 exaltados"),
    );
    await page.evaluate((profileId) => {
      const prefix = `exile-copilot:crafting-project:v1:${profileId}:`;
      const storageKey = Object.keys(localStorage).find((key) => key.startsWith(prefix));
      if (!storageKey) throw new Error("No se encontró el proyecto avanzado guardado");
      const project = JSON.parse(localStorage.getItem(storageKey) ?? "{}");
      project.attempts = Array.from({ length: 6 }, (_, index) => {
        const attemptNumber = index + 1;
        return {
          sessionId: `smoke-project-attempt-${attemptNumber}`,
          recordedAt: new Date(Date.now() - (6 - attemptNumber) * 86_400_000).toISOString(),
          actionLabel: "Orbe exaltado",
          resultName: `Núcleo de fénix ${attemptNumber}`,
          branch: "salvage",
          decisionKind: "stop",
          decisionTitle: "No gastes otra moneda todavía",
          addedModifiers: [`+${10 + attemptNumber} a la fuerza`],
          removedModifiers: [],
          protectedStatus: "preserved",
          successStatus: "not-fulfilled",
        };
      });
      localStorage.setItem(storageKey, JSON.stringify(project));
      window.dispatchEvent(
        new CustomEvent("exile-copilot:crafting-project-updated", {
          detail: { storageKey },
        }),
      );
    }, profile.id);
    await page.getByTestId("crafting-project-history").waitFor({ timeout: 10000 });
    check(
      `[${mode}] el proyecto conserva memoria de cada intento y su rama`,
      (await page.getByTestId("crafting-project-history").getAttribute("data-attempt-count")) === "6" &&
        (await page.getByTestId("crafting-project-history").innerText()).includes("Resultado aprovechable") &&
        (await page.getByTestId("mentor-contextual-mensaje").innerText()).includes("6 intentos registrados"),
    );
    const olderAttempts = page.getByTestId("crafting-project-older-attempts");
    check(
      `[${mode}] el historial largo muestra cuatro recientes y guarda el resto plegado`,
      (await page.getByTestId("crafting-project-recent-attempts").getByTestId("crafting-project-attempt").count()) === 4 &&
        (await olderAttempts.getByText("Ver 2 intentos anteriores").isVisible()) &&
        !(await page.getByTestId("crafting-project-previous-attempts").isVisible()),
    );
    await olderAttempts.locator("summary").click();
    check(
      `[${mode}] el jugador puede abrir todos los intentos anteriores con resultado y fecha`,
      (await page.getByTestId("crafting-project-previous-attempts").isVisible()) &&
        (await page.getByTestId("crafting-project-previous-attempts").getByTestId("crafting-project-attempt").count()) === 2 &&
        (await page.getByTestId("crafting-project-history").innerText()).includes("Núcleo de fénix 1"),
    );
    await page.screenshot({ path: join(SHOT_DIR, `taller-laboratorio-${mode}.png`), fullPage: false });
    await page.getByTestId("crafting-mode-coach").click();
    await page.getByTestId("crafting-coach").waitFor({ timeout: 15000 });
    await page.getByTestId("crafting-mode-laboratory").click();
    await page.getByTestId("crafting-expert-blueprint").waitFor({ timeout: 15000 });
    const persistedAdvancedContract = await page.evaluate((profileId) => {
      const prefix = `exile-copilot:crafting-project:v1:${profileId}:`;
      const storageKey = Object.keys(localStorage).find((key) => key.startsWith(prefix));
      return storageKey ? localStorage.getItem(storageKey) ?? "" : "";
    }, profile.id);
    check(
      `[${mode}] el proyecto conserva su contrato al salir y volver`,
      persistedAdvancedContract.includes("Daño físico aumentado un 81") &&
        (await page.getByTestId("crafting-expert-blueprint").getAttribute("data-status")) === "already-complete",
    );
    const maximumDepthAntes = erroresConsola.filter((entry) =>
      entry.includes("Maximum update depth exceeded"),
    ).length;
    await page.reload({ waitUntil: "networkidle" });
    await irA(page, "crafting");
    if (
      (await page.getByTestId("crafting-mode-chooser").getAttribute("data-mode")) !==
      "laboratory"
    ) {
      await page.getByTestId("crafting-mode-laboratory").click();
    }
    await page.getByTestId("crafting-expert-blueprint").waitFor({ timeout: 15000 });
    await wait(4_000);
    const maximumDepthDespues = erroresConsola.filter((entry) =>
      entry.includes("Maximum update depth exceeded"),
    ).length;
    check(
      `[${mode}] restaurar contrato e historial avanzado no crea un bucle de render`,
      maximumDepthDespues === maximumDepthAntes,
    );
    await page.getByTestId("crafting-mode-coach").click();
    await page.getByTestId("crafting-coach").waitFor({ timeout: 15000 });

    check(
      `[${mode}] con piezas importadas el guía muestra la primera sin abrir el banco`,
      (await page.getByTestId("coach-objeto").isVisible()) &&
        (await page.getByTestId("crafting-workspace").isVisible()) === false &&
        (await page.getByTestId("coach-objetivo-texto").isVisible()),
    );
    await page.screenshot({ path: join(SHOT_DIR, `taller-objeto-${mode}.png`), fullPage: false });

    // Densidad: qué se lee antes de desplegar nada.
    const palabras = (await page.getByTestId("crafting-coach").innerText())
      .trim()
      .split(/\s+/)
      .filter(Boolean).length;
    // «Lo que tiene esta pieza» lleva su propio tope: se descuenta del recorrido.
    const lectura = page.getByTestId("lectura-pieza");
    const contarPalabras = (texto) => texto.trim().split(/\s+/).filter(Boolean).length;
    const palabrasLectura = contarPalabras(await lectura.innerText());
    check(
      `[${mode}] el recorrido principal cabe en pocas palabras (${palabras - palabrasLectura})`,
      palabras - palabrasLectura <= 90,
    );
    check(
      `[${mode}] la lectura de la pieza responde en una frase y cabe en 60 palabras (${palabrasLectura})`,
      /^Da \S/.test(await page.getByTestId("lectura-pieza-frase").innerText()) &&
        palabrasLectura <= 60 &&
        !(await lectura.locator("li").first().isVisible()),
    );
    await lectura.locator("summary").click();
    check(
      `[${mode}] al desplegarla, cada línea de la pieza lleva su explicación`,
      (await lectura.locator("li").count()) > 0 &&
        (await lectura.locator("li").first().isVisible()) &&
        (await lectura.locator("li[data-family]:not([data-family='other']) p").count()) >= 2,
    );
    await lectura.locator("summary").click();
    await page.getByTestId("lectura-pieza-mejorar").click();
    check(
      `[${mode}] «Mejorarla» lleva a la pregunta del objetivo`,
      await page
        .waitForFunction(
          () => document.activeElement?.getAttribute("data-testid") === "coach-objetivo-texto",
          null,
          { timeout: 5000 },
        )
        .then(() => true, () => false),
    );
    const nombreLeido = (await page.getByTestId("coach-objeto").locator("h3").first().innerText()).trim();
    await page.getByTestId("lectura-pieza-comparar").click();
    await page.getByTestId("comparar-a").waitFor({ timeout: 15000 });
    check(
      `[${mode}] «Compararla con otra» lleva la pieza a la casilla A y deja lista la B`,
      (await page.getByTestId("comparar-a").innerText()).includes(nombreLeido) &&
        (await page.getByTestId("comparar-texto-b").isVisible()),
    );
    await irA(page, "crafting");
    await page.getByTestId("lectura-pieza-resistencias").click();
    check(
      `[${mode}] «Ver mis resistencias» abre la comprobación del personaje`,
      await page
        .waitForFunction(
          () => document.querySelector("#guia-panel-comprobar")?.hasAttribute("hidden") === false,
          null,
          { timeout: 15000 },
        )
        .then(() => true, () => false),
    );
    await irA(page, "crafting");
    await page.getByTestId("coach-objetivo-texto").waitFor({ timeout: 15000 });

    // Regresión del caso real: pedir una única de endgame no puede degradarse
    // a «elige daño o defensa» ni declarar terminada la pieza por un afijo.
    await page
      .getByTestId("coach-objetivo-texto")
      .fill(
        "quiero una ballesta única para mi mercenario kalguurano que tenga bonificadores tochisimos para endgame",
      );
    await page.getByTestId("coach-interpretar-objetivo").click();
    const projectIntent = page.getByTestId("coach-intencion-proyecto");
    await projectIntent.waitFor({ timeout: 10000 });
    check(
      `[${mode}] una única de endgame abre búsqueda/comparación y bloquea el gasto incremental`,
      (await projectIntent.getAttribute("data-intent")) === "unique-acquisition" &&
        (await projectIntent.innerText()).includes("No gastes en esta pieza") &&
        (await page.getByTestId("coach-unico-ir-mercado").isVisible()) &&
        (await page.getByTestId("coach-unico-cambiar-rara").isVisible()) &&
        (await page.getByTestId("coach-recomendacion").count()) === 0,
    );
    const projectBubble = page.getByTestId("mentor-speech-bubble");
    await projectBubble.waitFor({ state: "visible", timeout: 10000 });
    check(
      `[${mode}] la Mascota v3 mantiene el aviso importante hasta atenderlo`,
      (await projectBubble.getAttribute("data-source")) === "warning" &&
        (await projectBubble.getAttribute("data-priority")) === "important" &&
        (await projectBubble.getAttribute("data-auto-dismiss")) === "false" &&
        (await projectBubble.innerText()).includes("No gastes en esta pieza"),
    );
    await page.getByTestId("mentor-speech-dismiss").click();
    await page.getByTestId("coach-unico-ir-mercado").click();
    await page.waitForFunction(
      () => document.querySelector('[data-testid="tab-plan"]')?.getAttribute("data-state") === "active",
      undefined,
      { timeout: 10000 },
    );
    check(
      `[${mode}] la ruta de objeto único lleva a Plan y mercado`,
      (await page.getByTestId("tab-plan").getAttribute("data-state")) === "active",
    );
    await irA(page, "crafting");

    // El objetivo no puede perderse ni abrir el panel técnico equivocado al
    // convertir la petición de un único en un proyecto raro de endgame.
    await page.evaluate((profileId) => {
      const prefix = `exile-copilot:crafting-project:v1:${profileId}:`;
      for (const key of Object.keys(localStorage)) {
        if (key.startsWith(prefix)) localStorage.removeItem(key);
      }
    }, profile.id);
    await page.getByTestId("coach-unico-cambiar-rara").click();
    await page.getByTestId("coach-endgame-preparar").click();
    await page.getByTestId("crafting-expert-blueprint").waitFor({ timeout: 10000 });
    await page.waitForFunction(
      ({ profileId, objective }) => {
        const prefix = `exile-copilot:crafting-project:v1:${profileId}:`;
        const key = Object.keys(localStorage).find((candidate) => candidate.startsWith(prefix));
        return key ? (localStorage.getItem(key) ?? "").includes(objective) : false;
      },
      {
        profileId: profile.id,
        objective: "Quiero crear una pieza rara de endgame",
      },
      { timeout: 10000 },
    );
    const transferredProject = await page.evaluate((profileId) => {
      const prefix = `exile-copilot:crafting-project:v1:${profileId}:`;
      const key = Object.keys(localStorage).find((candidate) => candidate.startsWith(prefix));
      return key ? localStorage.getItem(key) ?? "" : "";
    }, profile.id);
    const endgameTransferEvidence = {
      mode:
        (await page.getByTestId("crafting-mode-chooser").getAttribute("data-mode")) ===
        "laboratory",
      objective: transferredProject.includes("Quiero crear una pieza rara de endgame"),
      basicToolsHidden:
        (await page.getByTestId("crafting-avanzado-toggle").isVisible()) === false,
    };
    check(
      `[${mode}] el objetivo endgame abre el Taller y llega escrito al contrato`,
      Object.values(endgameTransferEvidence).every(Boolean),
    );
    if (!Object.values(endgameTransferEvidence).every(Boolean)) {
      console.error(`[${mode}] evidencia del salto endgame: ${JSON.stringify(endgameTransferEvidence)}`);
    }
    await page.getByTestId("crafting-mode-coach").click();
    await page.getByTestId("crafting-coach").waitFor({ timeout: 10000 });

    // El jugador puede describir la build sin conocer la taxonomía interna.
    await page
      .getByTestId("coach-objetivo-texto")
      .fill("Quiero un arco destinado a mi arquera de hielo nivel 86");
    await page.getByTestId("coach-interpretar-objetivo").click();
    const baseAssessment = page.getByTestId("coach-evaluacion-base");
    await baseAssessment.waitFor({ timeout: 10000 });
    await baseAssessment.locator("summary").click();
    check(
      `[${mode}] «arquera de hielo» se convierte directamente en un contrato de frío`,
      (await page.getByTestId("coach-direccion-elegida").innerText()).includes("daño de hielo") &&
        (await baseAssessment.getAttribute("data-status")) === "controlled-attempt" &&
        (await page.getByTestId("coach-base-personaje").innerText()).includes("Vinculada a") &&
        (await page.getByTestId("coach-base-objetivo").innerText()).includes("daño de hielo") &&
        (await page.getByTestId("coach-base-decision").innerText()).includes("apuesta limitada"),
    );
    await baseAssessment.locator("summary").click();
    check(
      `[${mode}] el Mentor anuncia automáticamente el veredicto previo de la base`,
      (await page.getByTestId("mentor-speech-bubble").isVisible()) &&
        (await page.getByTestId("mentor-speech-bubble").innerText()).includes("intento controlado"),
    );
    await page.getByTestId("mentor-speech-dismiss").click();
    await page.getByTestId("coach-cambiar-direccion").click();

    // Un objetivo libre ambiguo no se convierte en una receta a escondidas.
    await page.getByTestId("coach-objetivo-texto").fill("Quiero más daño y resistencias");
    await page.getByTestId("coach-interpretar-objetivo").click();
    await page.getByTestId("coach-sin-evidencia").waitFor({ timeout: 10000 });
    check(
      `[${mode}] un objetivo libre ambiguo pide elegir una prioridad antes de gastar`,
      (await page.getByTestId("coach-sin-evidencia").innerText()).includes(
        "Elige cuál quieres trabajar primero",
      ) &&
        (await page.getByTestId("coach-elegir-damage").isVisible()) &&
        (await page.getByTestId("coach-elegir-defence").isVisible()),
    );

    // --- 3. Pieza normal → una única acción compatible -------------------
    await abrirPieza(page, "taller-normal");
    const recomendacion = page.getByTestId("coach-recomendacion");
    check(
      `[${mode}] pieza normal → Orbe de transmutación como única acción`,
      (await recomendacion.getAttribute("data-kind")) === "use-currency" &&
        (await recomendacion.getAttribute("data-action")) === "transmutation" &&
        (await page.getByTestId("coach-instruccion").innerText()).includes("Guantes en bruto"),
    );
    check(
      `[${mode}] antes de gastar declara cuándo debe detenerse el paso`,
      (await page.getByTestId("coach-condicion-parada").innerText()).includes("daño físico") &&
        (await page.getByTestId("coach-condicion-parada").innerText()).includes("tirada media o alta") &&
        (await page.getByTestId("coach-condicion-parada").innerText()).includes("1 paso"),
    );
    check(
      `[${mode}] el contrato permite elegir tirada mínima y límite antes de gastar`,
      (await page.getByTestId("coach-contrato-controles").locator("summary").isVisible()) &&
      (await page.getByTestId("coach-roll-minimum-middle").getAttribute("aria-pressed")) === "true" &&
        (await page.getByTestId("coach-attempt-limit-1").getAttribute("aria-pressed")) === "true",
    );
    await page.getByTestId("coach-contrato-controles").locator("summary").click();
    await page.getByTestId("coach-roll-minimum-high").click();
    await page.getByTestId("coach-attempt-limit-2").click();
    await page.getByTestId("coach-contrato-controles").locator("summary").click();
    check(
      `[${mode}] cambiar el contrato actualiza su resumen antes de gastar`,
      (await page.getByTestId("coach-condicion-parada").innerText()).includes("tirada alta") &&
        (await page.getByTestId("coach-condicion-parada").innerText()).includes("2 pasos"),
    );
    check(
      `[${mode}] el Mentor recibe la tirada y el límite elegidos`,
      (await page.getByTestId("mentor-contextual-titulo").innerText()).includes(
        "daño físico · tirada alta",
      ) &&
        (await page.getByTestId("mentor-contextual-mensaje").innerText()).includes("2 pasos") &&
        (await page.getByTestId("mentor-contextual-mensaje").innerText()).includes(
          "no como probabilidad",
        ),
    );
    check(
      `[${mode}] «Qué puede ocurrir» y «Ver detalles» llegan plegados`,
      (await recomendacion.locator("details[open]").count()) === 0 &&
      (await recomendacion.locator("details").count()) === 2,
    );
    await page.getByTestId("coach-lo-hare").click();
    check(
      `[${mode}] el contrato queda congelado mientras se espera el resultado`,
      (await page.getByTestId("coach-contrato-controles").count()) === 0,
    );
    const textoQueNoCuadra = TRANSMUTED_MACE_TEXT
      .replace("Clase de objeto: Guantes", "Clase de objeto: Bastones")
      .replace("Guantes de cuero de victoria", "Bastón distinto de victoria");
    await page.getByTestId("coach-resultado-texto").fill(textoQueNoCuadra);
    await page.getByTestId("coach-comparar").click();
    await page.getByTestId("coach-comparacion").waitFor({ timeout: 10000 });
    check(
      `[${mode}] si el texto no cuadra explica el motivo y permite corregirlo sin reiniciar`,
      (await page.getByTestId("coach-veredicto").textContent()).includes("La base cambió") &&
        (await page.getByTestId("coach-corregir-resultado").isVisible()) &&
        (await page.getByTestId("coach-objeto-resumen").innerText()).includes("pieza normal"),
    );
    await page.reload({ waitUntil: "networkidle" });
    await irA(page, "crafting");
    await page.getByTestId("coach-comparacion").waitFor({ timeout: 10000 });
    check(
      `[${mode}] recargar conserva «NO CUADRA» y no vuelve a autorizar el gasto`,
      (await page.getByTestId("coach-estado-resultado").innerText()).includes("NO CUADRA") &&
        (await page.getByTestId("coach-veredicto").textContent()).includes("La base cambió") &&
        (await page.getByTestId("coach-corregir-resultado").isVisible()) &&
        (await page.getByTestId("coach-recomendacion").count()) === 0,
    );
    await page.getByTestId("coach-diagnostico-comparacion").locator("summary").click();
    check(
      `[${mode}] un bloqueo muestra el snapshot anterior y las diferencias exactas`,
      (await page.getByTestId("coach-diagnostico-comparacion").innerText()).includes("Antes:") &&
        (await page.getByTestId("coach-diagnostico-comparacion").innerText()).includes("Después:") &&
        (await page.getByTestId("coach-diagnostico-nuevos").isVisible()),
    );
    await page.getByTestId("coach-corregir-resultado").click();
    check(
      `[${mode}] corregir conserva el texto anterior para poder editarlo`,
      (await page.getByTestId("coach-resultado-texto").evaluate((element) => element.value)) ===
        textoQueNoCuadra,
    );
    await page.getByTestId("coach-resultado-texto").fill(TRANSMUTED_MACE_TEXT);
    await page.getByTestId("coach-comparar").click();
    await page.getByTestId("coach-comparacion").waitFor({ timeout: 10000 });
    check(
      `[${mode}] un afijo ajeno permite solo el paso restante que el jugador autorizó`,
        (await page.getByTestId("coach-comparacion").getAttribute("data-verdict")) === "continue" &&
        (await page.getByTestId("coach-comparacion").innerText()).includes("modificador nuevo") &&
        (await page.getByTestId("coach-objeto-resumen").innerText()).includes("cabe uno más") &&
        (await page.getByTestId("coach-comparacion").getAttribute("data-decision-kind")) === "continue" &&
        /queda 1 paso/i.test(
          await page.getByTestId("coach-veredicto").textContent(),
        ) &&
        (await page.getByTestId("coach-seguir").isVisible()),
    );
    check(
      `[${mode}] el Mentor explica el progreso del contrato tras el resultado`,
      (await page.getByTestId("mentor-contextual-mensaje").innerText()).includes("Paso 1 de 2") &&
        (await page.getByTestId("mentor-contextual-mensaje").innerText()).includes(
          "Queda 1 paso",
        ),
    );
    const speechBubble = page.getByTestId("mentor-speech-bubble");
    await speechBubble.waitFor({ state: "visible", timeout: 10000 });
    check(
      `[${mode}] la Mascota v3 anuncia el resultado y marca una novedad sin pedir otra consulta`,
      (await speechBubble.getAttribute("data-cue-id"))?.startsWith("crafting-result:") === true &&
        (await speechBubble.getAttribute("data-source")) === "engine" &&
        (await speechBubble.innerText()).includes("Paso 1 de 2") &&
        (await speechBubble.getAttribute("data-priority")) === "notice" &&
        (await page.getByTestId("mentor-mascota").getAttribute("data-version")) === "3" &&
        (await page.getByTestId("mentor-mascota").getAttribute("data-attention")) === "true" &&
        (await page.getByTestId("mentor-contextual").getAttribute("data-collapsed")) === "true",
    );
    const mascotVoiceMotion = await page.getByTestId("mentor-mascota").evaluate((mascot) => {
      const previousState = mascot.getAttribute("data-state");
      mascot.setAttribute("data-state", "ai");
      const art = mascot.querySelector(".mentor-robot__art");
      const result = {
        animationName: art ? getComputedStyle(art).animationName : null,
        separateMouth: mascot.querySelector(".mentor-robot__mouth") !== null,
        source: art?.getAttribute("src") ?? "",
        loaded:
          art instanceof HTMLImageElement && art.complete && art.naturalWidth > 0,
        // Ojos dibujados encima del visor: con respuesta, los contentos se ven.
        happyEyes: (() => {
          const happy = mascot.querySelector(".mentor-robot__eyes-happy");
          if (!happy) return false;
          // Sin la transición, se lee el valor final del estado y no el de medio camino.
          happy.style.transition = "none";
          const opacity = getComputedStyle(happy).opacity;
          happy.style.transition = "";
          return opacity === "1";
        })(),
      };
      if (previousState === null) mascot.removeAttribute("data-state");
      else mascot.setAttribute("data-state", previousState);
      return result;
    });
    check(
      `[${mode}] al hablar pulsa la ilustración sin animar una boca separada`,
      mascotVoiceMotion.animationName === "mentor-robot-voice-glow" &&
        mascotVoiceMotion.separateMouth === false,
    );
    check(
      `[${mode}] la mascota ligera carga como recurso local y pone ojos contentos al hablar`,
      mascotVoiceMotion.loaded &&
        mascotVoiceMotion.source.endsWith("/mascot/copiloto-sin-ojos.webp") &&
        mascotVoiceMotion.happyEyes,
    );
    await page.getByTestId("mentor-speech-open").click();
    check(
      `[${mode}] pulsar el bocadillo abre la explicación completa`,
      (await page.getByTestId("mentor-contextual").getAttribute("data-collapsed")) === "false" &&
        (await page.getByTestId("mentor-mascota").getAttribute("data-attention")) === "false" &&
        (await page.getByTestId("mentor-contextual-mensaje").isVisible()),
    );
    await page.getByTestId("mentor-contextual-plegar").click();
    check(
      `[${mode}] tras el resultado ofrece reevaluar, cambiar de pieza o terminar`,
      (await page.getByTestId("coach-empezar-otra").innerText()).includes("Replantear") &&
        (await page.getByTestId("coach-cambiar-pieza-resultado").isVisible()) &&
        (await page.getByTestId("coach-terminar-resultado").isVisible()),
    );

    // --- 4. Pieza mágica incompleta --------------------------------------
    await abrirPieza(page, "taller-magico");
    check(
      `[${mode}] pieza mágica con hueco → Orbe de aumento`,
      (await recomendacion.getAttribute("data-action")) === "augmentation",
    );
    check(
      `[${mode}] una moneda sin conversión verificable no finge caber en el presupuesto`,
      (await page.getByTestId("coach-presupuesto").getAttribute("data-status")) ===
        "not-comparable" &&
        (await page.getByTestId("coach-presupuesto").innerText()).includes(
          "Sin inventario o conversión verificados",
        ) &&
        (await page.getByTestId("coach-lo-hare").isEnabled()),
    );
    check(
      `[${mode}] avisa de la consecuencia real de llenarla`,
      (await page.getByTestId("coach-aviso").innerText()).includes("límite observado"),
    );

    // --- 5. Pieza rara llena → parar -------------------------------------
    await abrirPieza(page, "taller-lleno");
    check(
      `[${mode}] pieza rara llena → parar, con motivo`,
      (await recomendacion.getAttribute("data-kind")) === "stop" &&
        (await recomendacion.innerText()).includes("llena") &&
        (await page.getByTestId("coach-lo-hare").count()) === 0,
    );
    // Cambiar objetivo y pegar otra pieza son acciones distintas: la primera
    // reinicia el contrato; solo la segunda abre el importador.
    await page.getByTestId("coach-otra-pieza").click();
    const changeItemDialog = page.getByRole("dialog", { name: "Pegar un objeto del juego" });
    await changeItemDialog.waitFor({ state: "visible", timeout: 10000 });
    const changeItemInput = changeItemDialog.locator("#item-text");
    await changeItemInput.waitFor({ state: "visible", timeout: 10000 });
    const changeItemDialogHasInput = await changeItemInput.isVisible();
    const fullRareItemSummary = await page.getByTestId("coach-objeto").innerText();
    check(
      `[${mode}] «Pegar otra pieza» abre directamente el importador`,
      changeItemDialogHasInput && fullRareItemSummary.includes("Coraza terminada"),
    );
    await changeItemDialog.getByRole("button", { name: "Cerrar", exact: true }).click();
    await changeItemDialog.waitFor({ state: "hidden", timeout: 10000 });

    // --- 6. Datos incompletos --------------------------------------------
    // El aviso sale al elegir la pieza, antes de preguntar nada: dice qué
    // hacer en una frase, con el botón de volver a pegar a la vista, y no
    // deja elegir un objetivo que luego no puede atender.
    await elegirPieza(page, "taller-incompleto");
    const incompleteCoach = page.getByTestId("crafting-coach");
    const incompleteBanner = incompleteCoach.getByTestId("crafting-repair-banner");
    await incompleteBanner.waitFor({ timeout: 10000 });
    const repairSummaryText = await incompleteBanner.getByTestId("crafting-repair-summary").innerText();
    const repasteNowVisible = await incompleteBanner.getByTestId("crafting-repair-repaste-now").isVisible();
    await incompleteBanner.getByTestId("crafting-repair-toggle").click();
    const repairEvidenceText = await incompleteBanner
      .getByTestId("crafting-repair-evidence-summary")
      .innerText();
    check(
      `[${mode}] datos incompletos → pedir la evidencia que falta, no gastar`,
      (await incompleteBanner.getByTestId("crafting-repair-category").getAttribute("data-kind")) ===
          "copy-incomplete" &&
        repairSummaryText.includes("Ctrl+Alt+C") &&
        repasteNowVisible &&
        /lo que sí veo/i.test(repairEvidenceText) &&
        /lo que falta/i.test(repairEvidenceText) &&
        (await incompleteBanner.getByTestId("crafting-repair-repaste").isVisible()) &&
        (await page.getByTestId("coach-direccion-damage").count()) === 0 &&
        (await page.getByTestId("coach-probar-practica").isVisible()),
    );
    await incompleteBanner.getByTestId("crafting-repair-show-report").click();
    const importReport = await incompleteBanner.getByTestId("crafting-repair-report").inputValue();
    check(
      `[${mode}] el fallo produce un informe local reproducible y revisable`,
      importReport.includes("Formato: EC-CRAFTING-IMPORT-1") &&
        importReport.includes("Parche declarado: 0.5.4f") &&
        importReport.includes("LECTURA PARCIAL") &&
        importReport.includes("Botas copiadas a medias") &&
        importReport.includes("No se ha enviado nada"),
    );
    await incompleteBanner.getByTestId("crafting-repair-copy-report").click();
    check(
      `[${mode}] copiar el informe confirma copia o deja selección manual`,
      /copiado|selección manual/i.test(
        await incompleteBanner.getByTestId("crafting-repair-copy-status").innerText(),
      ),
    );

    // --- 7. Cadena real: un resultado ajeno al objetivo frena ------------
    await abrirPieza(page, "taller-maza-real");
    check(
      `[${mode}] la maza mágica real empieza por Regio`,
      (await recomendacion.getAttribute("data-action")) === "regal",
    );
    await page.getByTestId("coach-lo-hare").click();
    await page.getByTestId("coach-resultado-texto").fill(REAL_MACE_AFTER_REGAL_TEXT);
    await page.getByTestId("coach-comparar").click();
    await page.getByTestId("coach-comparacion").waitFor({ timeout: 10000 });
    check(
      `[${mode}] Regio conserva el snapshot, frena y separa el bloqueo del encaje`,
      (await page.getByTestId("coach-comparacion").getAttribute("data-verdict")) === "stop" &&
        (await page.getByTestId("coach-cambios").innerText()).includes("+12 a la fuerza") &&
        (await page.getByTestId("coach-relacion-objetivo").getAttribute("title")).includes(
          "no coincide con tu objetivo principal: daño físico",
        ) &&
        (await page.getByTestId("coach-seguir").count()) === 0,
    );
    check(
      `[${mode}] al agotar el intento ofrece otra base sin empujar otra moneda`,
      (await page.getByTestId("coach-probar-otra-base").isVisible()) &&
        (await page.getByTestId("coach-empezar-otra").innerText()).includes("Cambiar objetivo"),
    );
    // El jugador puede replantearlo explícitamente desde el resultado actual;
    // no se encadena Exaltado a escondidas.
    await page.getByTestId("coach-empezar-otra").click();
    await page.getByTestId("coach-direccion-damage").click();
    const focusButtons = page.locator('button[data-testid^="coach-focus-"]');
    const focusHeights = await focusButtons.evaluateAll((buttons) =>
      buttons.map((button) => button.getBoundingClientRect().height),
    );
    const interpretButton = page.getByTestId("coach-interpretar-objetivo");
    await page.waitForTimeout(200);
    const disabledStyle = await interpretButton.evaluate((button) => ({
      disabled: button instanceof HTMLButtonElement && button.disabled,
      background: getComputedStyle(button).backgroundColor,
    }));
    check(
      `[${mode}] el objetivo exacto está agrupado, es táctil y la CTA bloqueada no finge estar activa`,
      (await page.getByTestId("coach-focus-grupos").isVisible()) &&
        focusHeights.length === 8 &&
        focusHeights.every((height) => height >= 44) &&
        disabledStyle.disabled &&
        disabledStyle.background !== "rgb(246, 182, 35)" &&
        (await page.getByText("Elige un objetivo exacto.", { exact: true }).isVisible()),
    );
    await page.getByTestId("coach-focus-physical").click();
    await recomendacion.waitFor({ timeout: 10000 });
    check(
      `[${mode}] solo tras replantearlo el banco usa el resultado de Regio`,
      (await recomendacion.getAttribute("data-action")) === "exalted" &&
        (await page.getByTestId("coach-objeto").innerText()).includes("Destructor de venganza"),
    );
    await page.getByTestId("coach-lo-hare").click();
    const dosCambios = `${REAL_MACE_AFTER_EXALTED_TEXT}\n{ Mod. de sufijo "extra" (Grado: 9) — Atributo }\n+7 a la destreza`;
    await page.getByTestId("coach-resultado-texto").fill(dosCambios);
    await page.getByTestId("coach-comparar").click();
    await page.getByTestId("coach-comparacion").waitFor({ timeout: 10000 });
    check(
      `[${mode}] dos cambios en un solo pegado no se confirman y permiten recuperar el estado actual`,
      (await page.getByTestId("coach-comparacion").getAttribute("data-verdict")) === "stop" &&
        (await page.getByTestId("coach-diagnostico-nuevos").locator("li").count()) === 2 &&
        (await page.getByTestId("coach-usar-resultado-base").isVisible()),
    );
    const storageAntesDeAdoptar = await page.evaluate(() => ({ ...localStorage }));
    await page.getByTestId("coach-usar-resultado-base").click();
    await page.getByTestId("coach-espera").waitFor({ timeout: 10000 });
    check(
      `[${mode}] adoptar el objeto observado consume el intento y no autoriza repetir la moneda`,
      (await page.getByTestId("coach-recomendacion").count()) === 0 &&
        (await page.getByTestId("coach-espera").isVisible()),
    );
    await page.reload({ waitUntil: "networkidle" });
    await irA(page, "crafting");
    await page.getByTestId("coach-espera").waitFor({ timeout: 10000 });
    check(
      `[${mode}] la parada por límite continúa bloqueada después de recargar`,
      (await page.getByTestId("coach-recomendacion").count()) === 0 &&
        (await page.getByTestId("coach-espera").isVisible()) &&
        (await page.getByTestId("coach-limite-agotado").isVisible()) &&
        (await page.getByTestId("coach-volver-accion").count()) === 0 &&
        (await page.getByTestId("coach-lo-hare").count()) === 0 &&
        (await page.getByTestId("coach-otra-pieza").isVisible()),
    );
    await page.evaluate((snapshot) => {
      localStorage.clear();
      Object.entries(snapshot).forEach(([key, value]) => localStorage.setItem(key, value));
    }, storageAntesDeAdoptar);
    await page.reload({ waitUntil: "networkidle" });
    await irA(page, "crafting");
    await page.getByTestId("coach-comparacion").waitFor({ timeout: 10000 });
    await page.getByTestId("coach-corregir-resultado").click();
    await page.getByTestId("coach-resultado-texto").fill(REAL_MACE_AFTER_EXALTED_TEXT);
    await page.getByTestId("coach-comparar").click();
    await page.getByTestId("coach-comparacion").waitFor({ timeout: 10000 });
    check(
      `[${mode}] Exaltado compara contra el Regio, reconoce daño físico y respeta los requisitos`,
      (await page.getByTestId("coach-comparacion").getAttribute("data-verdict")) === "stop" &&
        (await page.getByTestId("coach-cambios").innerText()).includes("Daño físico aumentado") &&
        (await page.getByTestId("coach-calidad-afijo").getAttribute("data-roll-band")) === "high" &&
        (await page.getByTestId("coach-calidad-afijo").getAttribute("data-goal-fit")) === "confirmed" &&
        (await page.getByTestId("coach-calidad-afijo").innerText()).includes("Alta") &&
        (await page.getByTestId("coach-calidad-afijo").innerText()).includes("Grado 8") &&
        (await page.getByTestId("coach-relacion-objetivo").getAttribute("title")).includes(
          "coincide con tu objetivo: daño físico",
        ) &&
        (await page.getByTestId("coach-rendimiento-arma").innerText()).includes(
          "98.7",
        ) &&
        (await page.getByTestId("coach-comparacion-objetivo-arma").innerText()).includes(
          "71.4 → 98.7",
        ) &&
        (await page.getByTestId("coach-veredicto").textContent()).includes(
          "no cumple requisitos",
        ),
    );

    // --- 8. «No sé qué necesita» -----------------------------------------
    // El perfil demo declara resistencias por debajo del umbral, así que SÍ
    // existe una carencia citable; el guía debe apoyarse en ese dato y no en
    // las etiquetas de la pieza.
    await elegirPieza(page, "taller-lleno");
    await page.getByTestId("coach-eleccion").waitFor({ timeout: 10000 });
    await page.getByTestId("coach-direccion-unknown").click();
    const sinEvidencia = page.getByTestId("coach-sin-evidencia");
    await sinEvidencia.waitFor({ timeout: 10000 });
    check(
      `[${mode}] «No sé qué necesita» separa carencia, encaje de pieza y decisión`,
      /personaje declara/.test(await sinEvidencia.innerText()) &&
        /%/.test(await sinEvidencia.innerText()) &&
        (await page.getByTestId("coach-contexto-encaje-pieza").innerText()).includes(
          "sea la pieza adecuada",
        ) &&
        (await page.getByTestId("coach-context-focus-resistances").innerText()).includes(
          "en esta pieza",
        ) &&
        (await page.getByTestId("coach-context-focus-resistances").isVisible()) &&
        (await page.getByTestId("coach-cambiar-pieza-contexto").isVisible()) &&
        (await page.getByTestId("coach-no-gastar-sin-evidencia").isVisible()) &&
        !/etiquetas de|ya lleva/.test(await sinEvidencia.innerText()),
    );
    await page.screenshot({ path: join(SHOT_DIR, `taller-no-se-${mode}.png`), fullPage: false });

    // Y ahora el caso SIN evidencia: mismo perfil con las resistencias por
    // encima del umbral, de modo que no exista ninguna carencia citable.
    const sinCarencia = {
      ...profile,
      resistances: { fire: 78, cold: 80, lightning: 76, chaos: -10 },
    };
    await context.request.post(`${BASE}/api/character`, {
      data: { profile: sinCarencia },
    });
    await page.reload({ waitUntil: "networkidle" });
    await irA(page, "crafting");
    await page.getByTestId("coach-objeto").waitFor({ timeout: 20000 });
    await page.getByTestId("coach-direccion-unknown").click();
    await page.getByTestId("coach-sin-evidencia").waitFor({ timeout: 10000 });
    check(
      `[${mode}] sin carencia comprobable dice que no puede decidirlo y ofrece salida`,
      (await page.getByTestId("coach-sin-evidencia").innerText()).includes(
        "No encuentro una prioridad concreta en tu plan ni una carencia medible en el personaje.",
      ) &&
        (await page.getByTestId("coach-elegir-damage").isVisible()) &&
        (await page.getByTestId("coach-elegir-defence").isVisible()) &&
        (await page.getByTestId("coach-no-gastar-sin-evidencia").isVisible()) &&
        (await page.getByTestId("coach-direccion-elegida").count()) === 0,
    );
    await page.screenshot({
      path: join(SHOT_DIR, `taller-sin-evidencia-${mode}.png`),
      fullPage: false,
    });
    // «No gastar todavía» también desde aquí, y sin perder la pieza.
    await page.getByTestId("coach-no-gastar-sin-evidencia").click();
    await page.getByTestId("coach-espera").waitFor({ timeout: 10000 });
    check(
      `[${mode}] desde la falta de evidencia también se puede aparcar sin perder la pieza`,
      (await page.getByTestId("coach-objeto").innerText()).length > 0,
    );
    await page.getByTestId("coach-otro-camino").click();
    // Se restaura el expediente original para el resto del recorrido.
    await context.request.post(`${BASE}/api/character`, {
      data: { profile },
    });
    await page.reload({ waitUntil: "networkidle" });
    await irA(page, "crafting");
    await page.getByTestId("coach-objeto").waitFor({ timeout: 20000 });

    // --- 8. Recorrido completo con la ballesta real ----------------------
    await abrirPiezaConObjetivo(
      page,
      "taller-ballesta",
      "Quiero más daño de hielo sin perder velocidad de ataque",
    );
    check(
      `[${mode}] el objetivo escrito se conserva y se interpreta antes de gastar`,
      (await page.getByTestId("coach-direccion-elegida").getAttribute("data-player-goal")) ===
        "Quiero más daño de hielo sin perder velocidad de ataque" &&
        (await page.getByTestId("coach-direccion-elegida").innerText()).toLocaleLowerCase("es").includes(
          "daño de hielo",
        ),
    );
    check(
      `[${mode}] vincula «no perder velocidad de ataque» a una línea real de la pieza`,
      (await page.getByTestId("coach-protecciones").innerText()).includes(
        "Velocidad de ataque aumentada un 13",
      ) &&
        (await page.getByTestId("coach-protecciones-no-vinculadas").count()) === 0,
    );
    check(
      `[${mode}] la ballesta real recibe una única acción compatible`,
      (await recomendacion.getAttribute("data-action")) === "exalted",
    );
    await page.reload({ waitUntil: "networkidle" });
    await irA(page, "crafting");
    await page.getByTestId("coach-recomendacion").waitFor({ timeout: 10000 });
    check(
      `[${mode}] recargar conserva el contrato del Coach para la misma pieza`,
      (await page.getByTestId("coach-direccion-elegida").getAttribute("data-player-goal")) ===
        "Quiero más daño de hielo sin perder velocidad de ataque" &&
        (await page.getByTestId("coach-protecciones").innerText()).includes(
          "Velocidad de ataque aumentada un 13",
        ),
    );
    const crossbowBudgetStatus = await page.getByTestId("coach-presupuesto").getAttribute("data-status");
    const crossbowBudgetText = await page.getByTestId("coach-presupuesto").innerText();
    const crossbowMentorText = await page.getByTestId("mentor-contextual-mensaje").innerText();
    check(
      `[${mode}] Exaltado se contrasta con el límite sin que el Mentor invente seguridad`,
      crossbowBudgetStatus === "within-budget" &&
        crossbowBudgetText.includes(
          "1 exaltado de un límite de 50 exaltados",
        ) &&
        !/garantiz|rentable|segur[oa]/i.test(crossbowMentorText),
    );
    await irA(page, "plan");
    const marketContext = page.getByTestId("market-context-details");
    if ((await marketContext.getAttribute("open")) === null) {
      await marketContext.locator("summary").click();
    }
    await page.locator("#market-budget").fill("0");
    await irA(page, "crafting");
    await page.getByTestId("coach-presupuesto").waitFor({ timeout: 10000 });
    check(
      `[${mode}] el guía bloquea un Exaltado que supera el límite declarado`,
      (await page.getByTestId("coach-presupuesto").getAttribute("data-status")) ===
        "over-budget" &&
        !(await page.getByTestId("coach-lo-hare").isEnabled()) &&
        (await page.getByTestId("coach-presupuesto-cambiar").isVisible()),
    );
    await page.getByTestId("coach-presupuesto-cambiar").click();
    if ((await marketContext.getAttribute("open")) === null) {
      await marketContext.locator("summary").click();
    }
    await page.locator("#market-budget").fill("50");
    await irA(page, "crafting");
    await page.getByTestId("coach-presupuesto").waitFor({ timeout: 10000 });
    check(
      `[${mode}] el encabezado dice «Siguiente paso», no que sea la mejor`,
      // `innerText` aplica `text-transform`, así que se compara sin distinguir
      // mayúsculas: lo que importa es la fórmula, no su presentación.
      /siguiente paso/i.test(await recomendacion.innerText()) &&
        !/mejor forma|la mejor manera|garantiz/i.test(await recomendacion.innerText()),
    );
    const aviso = page.getByTestId("coach-aleatoriedad");
    check(
      `[${mode}] la aleatoriedad y el límite de dirección se ven sin desplegar nada`,
      (await aviso.isVisible()) &&
        (await aviso.getAttribute("data-steering")) !== "directed" &&
        (await aviso.getAttribute("data-goal-fit")) === "not-confirmed" &&
        (await aviso.innerText()).includes("no puedo dirigirlo hacia daño"),
    );
    const confirmacionDentroDelJuego = page.getByTestId("coach-lo-hare");
    check(
      `[${mode}] la web espera a que el jugador confirme el paso hecho en PoE2`,
      (await page.getByTestId("coach-instruccion").innerText()).startsWith("Dentro de PoE2:") &&
        (await confirmacionDentroDelJuego.innerText()).includes("Ya lo hice en PoE2") &&
        (await confirmacionDentroDelJuego.getAttribute("aria-label")).includes("Orbe exaltado") &&
        !(await confirmacionDentroDelJuego.innerText()).includes("Aceptar riesgo") &&
        (await page.getByTestId("coach-no-gastar").isVisible()) &&
        (await page.getByTestId("coach-explorar-avanzado").isVisible()),
    );
    const contar = async (testId) => {
      const textoVisible = await page.getByTestId(testId).evaluate((element) => {
        const copy = element.cloneNode(true);
        if (!(copy instanceof HTMLElement)) return "";
        copy.querySelectorAll("[hidden], details:not([open]) > :not(summary)").forEach((node) => node.remove());
        return copy.textContent ?? "";
      });
      return textoVisible.trim().split(/\s+/).filter(Boolean).length;
    };
    const palabrasDecision = await contar("coach-recomendacion");
    const palabrasPanel = await contar("crafting-coach");
    check(
      `[${mode}] la decisión visible cabe en 80 palabras (${palabrasDecision})`,
      palabrasDecision <= 80,
    );
    check(
      `[${mode}] el panel entero no se convierte en documentación (${palabrasPanel})`,
      palabrasPanel <= 130,
    );
    await page.screenshot({ path: join(SHOT_DIR, `taller-recomendacion-${mode}.png`), fullPage: false });

    // «No gastar todavía» cierra el paso sin perder la pieza.
    await page.getByTestId("coach-no-gastar").click();
    await page.getByTestId("coach-espera").waitFor({ timeout: 10000 });
    check(
      `[${mode}] «No gastar todavía» cierra en corto y conserva la pieza`,
      (await page.getByTestId("coach-espera").innerText()).includes("sigue como está") &&
        (await page.getByTestId("coach-objeto").innerText()).includes("Núcleo de fénix") &&
        !/fracas|has fallado|error/i.test(await page.getByTestId("coach-espera").innerText()),
    );
    await page.screenshot({ path: join(SHOT_DIR, `taller-no-gastar-${mode}.png`), fullPage: false });
    await page.getByTestId("coach-volver-accion").click();
    await page.getByTestId("coach-recomendacion").waitFor({ timeout: 10000 });

    // «Explorar herramientas avanzadas» solo abre el banco.
    await page.getByTestId("coach-explorar-avanzado").click();
    await page.getByTestId("crafting-workspace").waitFor({ timeout: 15000 });
    check(
      `[${mode}] explorar avanzadas abre el banco sin prometer una receta dirigida`,
      !/dirig|garantiz|conseguir[áa] daño|asegura/i.test(
        await page.getByTestId("crafting-workspace").innerText(),
      ),
    );
    await page.getByTestId("crafting-avanzado-toggle").click();

    await page.getByTestId("coach-lo-hare").click();
    await page.getByTestId("coach-registro").waitFor({ timeout: 10000 });
    check(
      `[${mode}] tras confirmar el paso hecho en PoE2 el foco cae en el pegado del resultado`,
      await page.evaluate(
        () => document.activeElement?.getAttribute("data-testid") === "coach-resultado-texto",
      ),
    );
    await page.reload({ waitUntil: "networkidle" });
    await irA(page, "crafting");
    await page.getByTestId("coach-registro").waitFor({ timeout: 10000 });
    check(
      `[${mode}] recargar mientras espera el resultado conserva el intento pendiente`,
      (await page.getByTestId("coach-registro").innerText()).includes("¿Qué te ha salido?") &&
        (await page.getByTestId("coach-objeto").innerText()).includes("Núcleo de fénix") &&
        (await page.getByTestId("coach-recomendacion").count()) === 0,
    );
    await page.screenshot({ path: join(SHOT_DIR, `taller-registro-${mode}.png`), fullPage: false });

    const resultado = `${CROSSBOW_TEXT.trim()}\n{ Mod. de sufijo "sintético del smoke" (Grado: 1) — Daño, Ataque }\n+19% a la velocidad de ataque añadida por la prueba`;
    await page.getByTestId("coach-resultado-texto").fill(resultado);
    await page.getByTestId("coach-comparar").click();
    await page.waitForTimeout(500);
    if (await page.getByTestId("coach-error").isVisible().catch(() => false)) {
      throw new Error(
        `la comparación final devolvió un error visible: ${await page.getByTestId("coach-error").innerText()}`,
      );
    }
    await page.getByTestId("coach-comparacion").waitFor({ timeout: 20000 });
    const comparacion = await page.getByTestId("coach-comparacion").innerText();
    check(
      `[${mode}] el antes/después dice qué cambió y qué se conservó`,
      (await page.getByTestId("coach-cambios").innerText()).includes("velocidad de ataque") &&
        (await page.getByTestId("coach-hechos-resultado").innerText()).includes("Nada perdido"),
    );
    check(
      `[${mode}] tras llenar la pieza, el veredicto es parar`,
      (await page.getByTestId("coach-comparacion").getAttribute("data-verdict")) === "stop",
    );
    check(
      `[${mode}] no promete que el resultado estuviera garantizado`,
      !/garantiz/i.test(comparacion),
    );
    check(
      `[${mode}] un afijo ajeno al objetivo se describe como tal y detiene la cadena`,
      (await page.getByTestId("coach-calidad-afijo").getAttribute("data-goal-fit")) ===
        "not-confirmed" &&
        (await page.getByTestId("coach-calidad-afijo").innerText()).includes("No encaja") &&
        (await page.getByTestId("coach-salvedad-mejora").textContent()).includes("pieza completa") &&
        (await page.getByTestId("coach-comparacion").getAttribute("data-verdict")) === "stop" &&
        !/es una mejora|ha mejorado/i.test(comparacion),
    );
    const resultLayout = await page.getByTestId("coach-comparacion").evaluate((card) => {
      const visibleText = Array.from(card.querySelectorAll("*"))
        .filter((node) => {
          const style = getComputedStyle(node);
          return node.children.length === 0 &&
            !node.classList.contains("sr-only") &&
            node.closest("details:not([open])") === null &&
            style.display !== "none" &&
            style.visibility !== "hidden";
        })
        .map((node) => node.textContent ?? "")
        .join(" ");
      const visibleWords = visibleText.trim().split(/\s+/).filter(Boolean).length;
      const buttons = Array.from(card.querySelectorAll("button")).filter((button) => {
        const rect = button.getBoundingClientRect();
        const style = getComputedStyle(button);
        return rect.width > 0 && rect.height > 0 && style.visibility !== "hidden";
      });
      return {
        visibleWords,
        primaryLabels: buttons
          .filter((button) => button.getAttribute("data-variant") === "default")
          .map((button) => button.textContent?.trim() ?? ""),
        buttonHeights: buttons.map((button) => button.getBoundingClientRect().height),
        valueFontSizes: Array.from(
          card.querySelectorAll('[data-testid="coach-rendimiento-arma"] .text-xl'),
        ).map((node) => Number.parseFloat(getComputedStyle(node).fontSize)),
      };
    });
    check(
      `[${mode}] el parte muestra un veredicto con palabra e icono y una sola acción dorada coherente`,
      (await page.getByTestId("coach-estado-resultado").innerText()).includes("PARA") &&
        resultLayout.primaryLabels.length === 1 &&
        !resultLayout.primaryLabels.includes("Probar otra base"),
    );
    check(
      `[${mode}] cifras y densidad forman un parte escaneable (${resultLayout.visibleWords} palabras)`,
      resultLayout.visibleWords <= 70 &&
        resultLayout.valueFontSizes.length === 3 &&
        resultLayout.valueFontSizes.every((size) => size >= 20),
    );
    const desktopViewport = page.viewportSize();
    await page.setViewportSize({ width: 390, height: 844 });
    const mobileResult = await page.getByTestId("coach-comparacion").evaluate((card) => ({
      height: card.getBoundingClientRect().height,
      clientWidth: card.clientWidth,
      scrollWidth: card.scrollWidth,
      buttonHeights: Array.from(card.querySelectorAll("button"))
        .filter((button) => button.getBoundingClientRect().height > 0)
        .map((button) => button.getBoundingClientRect().height),
    }));
    check(
      `[${mode}] el parte móvil cabe en 520 px, no desborda y sus acciones son táctiles (${Math.round(mobileResult.height)} px)`,
      mobileResult.height <= 520 &&
        mobileResult.scrollWidth === mobileResult.clientWidth &&
        mobileResult.buttonHeights.every((height) => height >= 44),
    );
    if (desktopViewport) await page.setViewportSize(desktopViewport);
    await page.screenshot({ path: join(SHOT_DIR, `taller-comparacion-${mode}.png`), fullPage: false });

    // --- 9. Banco avanzado: plegado, con estado --------------------------
    const toggle = page.getByTestId("crafting-avanzado-toggle");
    check(
      `[${mode}] el banco avanzado arranca plegado y no compite`,
      (await toggle.getAttribute("data-open")) === "false" &&
        (await page.getByTestId("crafting-workspace").isVisible()) === false,
    );
    const focoEnOculto = await page.evaluate(() => {
      const banco = document.querySelector('[data-testid="crafting-workspace"]');
      if (!banco) return "sin-banco";
      const focusables = banco.querySelectorAll("button, input, textarea, select, a[href]");
      for (const element of focusables) {
        element.focus?.();
        if (document.activeElement === element) return "foco-en-oculto";
      }
      return "ok";
    });
    check(
      `[${mode}] el foco no puede entrar en el banco plegado (${focoEnOculto})`,
      focoEnOculto === "ok",
    );

    await toggle.click();
    await page.getByTestId("crafting-workspace").waitFor({ timeout: 15000 });
    check(
      `[${mode}] al desplegarlo el banco conserva su comportamiento`,
      (await page.getByTestId("crafting-workspace").innerText()).includes("Banco de crafting") &&
        (await page.getByTestId("crafting-route").count()) === 1,
    );
    await page.getByTestId("crafting-item-taller-lleno").click();
    await page.waitForFunction(
      () =>
        document
          .querySelector('[data-testid="crafting-item-taller-lleno"]')
          ?.getAttribute("data-active") === "true",
      undefined,
      { timeout: 10000 },
    );
    await page.screenshot({ path: join(SHOT_DIR, `taller-avanzado-${mode}.png`), fullPage: false });

    // --- 10. Cambiar de modo no borra nada -------------------------------
    await page.getByTestId("crafting-mode-academy").click();
    await page.getByTestId("academia-crafting").waitFor({ timeout: 15000 });
    await page.getByTestId("crafting-mode-coach").click();
    await page.getByTestId("crafting-coach").waitFor({ timeout: 15000 });
    check(
      `[${mode}] volver de la Academia conserva pieza elegida y banco desplegado`,
      (await page
        .getByTestId("crafting-item-taller-lleno")
        .getAttribute("data-active")) === "true" &&
        (await toggle.getAttribute("data-open")) === "true" &&
        (await page.getByTestId("crafting-workspace").isVisible()),
    );

    // --- 11. Teclado -----------------------------------------------------
    await elegirPieza(page, "taller-magico");
    await page.getByTestId("coach-eleccion").waitFor({ timeout: 10000 });
    await page.getByTestId("coach-direccion-damage").focus();
    await page.keyboard.press("Enter");
    await page.getByTestId("coach-focus-physical").focus();
    await page.keyboard.press("Enter");
    await page.getByTestId("coach-recomendacion").waitFor({ timeout: 10000 });
    check(
      `[${mode}] se puede decidir con teclado y el foco va a la recomendación`,
      await page.evaluate(
        () => document.activeElement?.closest('[data-testid="coach-recomendacion"]') !== null,
      ),
    );

    // --- 12. Móvil: el mentor no tapa nada -------------------------------
    await page.setViewportSize({ width: 320, height: 720 });
    await wait(300);
    const mobileWorkspaceLabels = await page.evaluate(() =>
      ["tab-expediente", "tab-plan", "tab-crafting"].map((testId) => {
        const tab = document.querySelector(`[data-testid="${testId}"]`);
        const visibleLabel = tab
          ? [...tab.querySelectorAll("span")].find(
              (span) => getComputedStyle(span).display !== "none",
            )
          : null;
        return {
          text: visibleLabel?.textContent?.trim() ?? "",
          clipped: visibleLabel
            ? visibleLabel.scrollWidth > visibleLabel.clientWidth
            : true,
        };
      }),
    );
    check(
      `[${mode}] la navegación móvil muestra los tres nombres completos`,
      mobileWorkspaceLabels.map(({ text }) => text).join("|") ===
        "Personaje|Plan|Crafting" &&
        mobileWorkspaceLabels.every(({ clipped }) => !clipped),
    );
    await page.setViewportSize({ width: 390, height: 844 });
    await wait(300);
    const anchoMovil = await page.evaluate(() => ({
      client: document.documentElement.clientWidth,
      scroll: document.documentElement.scrollWidth,
    }));
    check(
      `[${mode}] 390 px sin desbordamiento horizontal (${anchoMovil.client}/${anchoMovil.scroll})`,
      anchoMovil.scroll <= anchoMovil.client + 1,
    );

    // Se comprueba DURANTE la decisión, no en una captura: se desplaza cada
    // elemento clave a la vista y se mide su solape real con el mentor.
    const objetivos = [
      "coach-objeto",
      "coach-recomendacion",
      "coach-lo-hare",
      "coach-otro-camino",
    ];
    let solapados = [];
    for (const testId of objetivos) {
      const locator = page.getByTestId(testId);
      if ((await locator.count()) === 0) continue;
      await locator.scrollIntoViewIfNeeded();
      await wait(120);
      const rects = await page.evaluate((id) => {
        const objetivo = document.querySelector(`[data-testid="${id}"]`);
        const mentor = document.querySelector('[data-testid="mentor-contextual"]');
        const r = (element) => {
          if (!element) return null;
          const box = element.getBoundingClientRect();
          return { top: box.top, left: box.left, right: box.right, bottom: box.bottom };
        };
        return { objetivo: r(objetivo), mentor: r(mentor) };
      }, testId);
      if (seSolapan(rects.objetivo, rects.mentor)) solapados.push(testId);
    }
    check(
      `[${mode}] el mentor no tapa objeto, recomendación ni botones en móvil (${solapados.join(", ") || "ninguno"})`,
      solapados.length === 0,
    );

    // Y tampoco al desplegarlo, que es cuando más sitio ocupa. Se comprueba
    // rehaciendo una decisión real: la app mueve el foco y desplaza la vista.
    // El mentor puede llegar abierto o como mascota según el estado conservado
    // por el recorrido. Abrirlo mediante el control que sea realmente visible
    // evita que la prueba intente pulsar el botón interno de un panel oculto.
    if ((await page.getByTestId("mentor-contextual").getAttribute("data-collapsed")) === "true") {
      await page.getByTestId("mentor-mascota").click();
    }
    await wait(400);
    const reservaMentor = await page.evaluate(() => {
      const mentor = document.querySelector('[data-testid="mentor-contextual"]');
      if (!mentor) return null;
      const inset = Number.parseFloat(
        getComputedStyle(document.documentElement).getPropertyValue("--mentor-inset"),
      );
      return { inset, height: mentor.getBoundingClientRect().height };
    });
    check(
      `[${mode}] al abrir el mentor se reserva su altura real`,
      reservaMentor !== null &&
        Number.isFinite(reservaMentor.inset) &&
        reservaMentor.inset >= reservaMentor.height,
    );
    await page.getByTestId("coach-cambiar-direccion").click();
    await page.getByTestId("coach-eleccion").waitFor({ timeout: 10000 });
    await page.getByTestId("coach-direccion-defence").click();
    await page.getByTestId("coach-focus-maximum-life").click();
    await page.getByTestId("coach-recomendacion").waitFor({ timeout: 10000 });
    await wait(700);
    // Con el mentor abierto ocupa parte de la pantalla; lo exigible es que el
    // jugador pueda leer la decisión y llegar a sus botones desplazándose.
    const tapados = [];
    for (const testId of ["coach-instruccion", "coach-acciones"]) {
      await page.evaluate((id) => {
        document.querySelector(`[data-testid="${id}"]`)?.scrollIntoView({ block: "nearest" });
      }, testId);
      await wait(250);
      const rects = await page.evaluate((id) => {
        const objetivo = document.querySelector(`[data-testid="${id}"]`);
        const mentor = document.querySelector('[data-testid="mentor-contextual"]');
        const r = (element) => {
          if (!element) return null;
          const box = element.getBoundingClientRect();
          return { top: box.top, left: box.left, right: box.right, bottom: box.bottom };
        };
        return { objetivo: r(objetivo), mentor: r(mentor) };
      }, testId);
      if (seSolapan(rects.objetivo, rects.mentor)) tapados.push(testId);
    }
    check(
      `[${mode}] con el mentor desplegado la decisión y sus botones siguen alcanzables (${tapados.join(", ") || "ninguno tapado"})`,
      tapados.length === 0,
    );
    await page.screenshot({ path: join(SHOT_DIR, `taller-movil-${mode}.png`), fullPage: false });
    await page.getByTestId("mentor-contextual-plegar").click();
    await page.setViewportSize({ width: 1440, height: 1000 });

    // --- 13. Reparar desde Crafting también persiste --------------------
    const incompleteMaceText = REAL_MAGIC_MACE_TEXT.split("\n")
      .filter((line) => !line.trim().startsWith("{ Mod."))
      .join("\n");
    const incompleteMaceResponse = await context.request.post(
      `${BASE}/api/import/item-text`,
      { data: { text: incompleteMaceText, patch: "0.5.4f" } },
    );
    if (!incompleteMaceResponse.ok()) {
      throw new Error(`no se pudo preparar la copia incompleta: HTTP ${incompleteMaceResponse.status()}`);
    }
    const incompleteMace = (await incompleteMaceResponse.json()).item;
    incompleteMace.id = "taller-reparacion-persistida";
    const repairProfile = {
      ...profile,
      id: "taller-smoke-reparacion",
      items: [incompleteMace],
    };
    const savedRepairProfile = await context.request.post(`${BASE}/api/character`, {
      data: { profile: repairProfile },
    });
    if (!savedRepairProfile.ok()) {
      throw new Error(`no se pudo guardar el perfil de reparación: HTTP ${savedRepairProfile.status()}`);
    }
    await page.evaluate((id) => localStorage.setItem("exile-copilot:characterId", id), repairProfile.id);
    await page.reload({ waitUntil: "networkidle" });
    await irA(page, "crafting");
    const repairCoach = page.getByTestId("crafting-coach");
    await repairCoach.getByTestId("crafting-repair-toggle").click();
    await repairCoach.getByTestId("crafting-repair-repaste").click();
    const repairDialog = page.getByRole("dialog");
    await repairDialog.locator("#item-text").fill(REAL_MAGIC_MACE_TEXT);
    await repairDialog.getByRole("button", { name: "Analizar objeto" }).click();
    const repairCollision = page.getByTestId("item-slot-collision-dialog");
    await repairCollision
      .getByRole("button", { name: `Sustituir ${incompleteMace.name}` })
      .click();
    await repairDialog.waitFor({ state: "hidden", timeout: 15000 });
    await page.reload({ waitUntil: "networkidle" });
    await irA(page, "crafting");
    const repairCategoriesAfterReload = await page.getByTestId("crafting-repair-category").count();
    const repairedCoachSummary = await page.getByTestId("coach-objeto").innerText();
    check(
      `[${mode}] la pieza corregida desde Crafting sobrevive a la recarga`,
      repairCategoriesAfterReload === 0 &&
        repairedCoachSummary.includes("Maza de procesión de victoria"),
    );

    // --- 14. Dos personajes con el mismo id de objeto ------------------
    // Esta es una colisión realista: dos expedientes pueden importar la misma
    // pieza y producir el mismo id estable. El contrato pertenece al personaje,
    // no solo al objeto. La prueba alterna ambos perfiles con recargas reales
    // para impedir que objetivo, fase o CTA de gasto crucen de uno a otro.
    const sharedItem = structuredClone(profile.items[0]);
    sharedItem.id = "coach-shared-item";
    const companionItem = structuredClone(profile.items[1]);
    companionItem.id = "coach-shared-companion";
    const ownerA = {
      ...profile,
      id: "coach-owner-a",
      name: "Artesana A",
      items: [structuredClone(sharedItem), structuredClone(companionItem)],
    };
    const ownerB = {
      ...profile,
      id: "coach-owner-b",
      name: "Artesano B",
      items: [structuredClone(sharedItem), structuredClone(companionItem)],
    };
    for (const owner of [ownerA, ownerB]) {
      const savedOwner = await context.request.post(`${BASE}/api/character`, {
        data: { profile: owner },
      });
      if (!savedOwner.ok()) {
        throw new Error(`no se pudo guardar ${owner.id}: HTTP ${savedOwner.status()}`);
      }
    }

    const activateOwner = async (profileId) => {
      await page.evaluate(
        (id) => localStorage.setItem("exile-copilot:characterId", id),
        profileId,
      );
      await page.reload({ waitUntil: "networkidle" });
      await irA(page, "crafting");
      const coachMode = page.getByTestId("crafting-mode-coach");
      if ((await coachMode.getAttribute("data-active")) !== "true") {
        await coachMode.click();
      }
      await page.getByTestId("crafting-coach").waitFor({ timeout: 15000 });
    };

    const goalA = "Quiero más daño de hielo sin perder velocidad de ataque";
    const goalB = "Quiero más daño de hielo sin perder precisión";
    await activateOwner(ownerA.id);
    await abrirPiezaConObjetivo(page, sharedItem.id, goalA);
    check(
      `[${mode}] el personaje A guarda su contrato sobre el objeto compartido`,
      (await page.getByTestId("coach-direccion-elegida").getAttribute("data-player-goal")) ===
        goalA &&
        (await page.getByTestId("coach-recomendacion").isVisible()),
    );
    await page.reload({ waitUntil: "networkidle" });
    await irA(page, "crafting");
    await page.getByTestId("coach-recomendacion").waitFor({ timeout: 10000 });
    check(
      `[${mode}] recargar A conserva exactamente su objetivo`,
      (await page.getByTestId("coach-direccion-elegida").getAttribute("data-player-goal")) ===
        goalA,
    );
    await page.getByTestId("coach-lo-hare").click();
    await page.getByTestId("coach-registro").waitFor({ timeout: 10000 });

    await activateOwner(ownerB.id);
    check(
      `[${mode}] B empieza limpio aunque reutilice el mismo id de objeto`,
      (await page.getByTestId("crafting-coach").getAttribute("data-phase")) === "choose" &&
        (await page.getByTestId("coach-eleccion").isVisible()) &&
        (await page.getByTestId("coach-recomendacion").count()) === 0 &&
        (await page.getByTestId("coach-lo-hare").count()) === 0,
    );
    await abrirPiezaConObjetivo(page, sharedItem.id, goalB);
    check(
      `[${mode}] B puede crear un contrato distinto sobre el mismo objeto`,
      (await page.getByTestId("coach-direccion-elegida").getAttribute("data-player-goal")) ===
        goalB &&
        (await page.getByTestId("coach-recomendacion").isVisible()),
    );

    await activateOwner(ownerA.id);
    await page.getByTestId("coach-registro").waitFor({ timeout: 10000 });
    check(
      `[${mode}] volver a A recupera su intento pendiente, no la fase de B`,
      (await page.getByTestId("crafting-coach").getAttribute("data-phase")) ===
        "await-result" &&
        (await page.getByTestId("coach-direccion-elegida").getAttribute("data-player-goal")) ===
          goalA &&
        (await page.getByTestId("coach-registro").isVisible()) &&
        (await page.getByTestId("coach-recomendacion").count()) === 0,
    );
    await page.getByTestId("coach-volver-recomendacion").click();
    await page.getByTestId("coach-recomendacion").waitFor({ timeout: 10000 });
    await page.getByTestId("coach-no-gastar").click();
    await page.getByTestId("coach-espera").waitFor({ timeout: 10000 });

    await activateOwner(ownerB.id);
    await page.getByTestId("coach-recomendacion").waitFor({ timeout: 10000 });
    check(
      `[${mode}] B continúa en recomendación tras aparcar A`,
      (await page.getByTestId("crafting-coach").getAttribute("data-phase")) === "recommend" &&
        (await page.getByTestId("coach-direccion-elegida").getAttribute("data-player-goal")) ===
          goalB &&
        (await page.getByTestId("coach-lo-hare").isVisible()),
    );

    await activateOwner(ownerA.id);
    await page.getByTestId("coach-espera").waitFor({ timeout: 10000 });
    check(
      `[${mode}] A conserva HOLD sin heredar la CTA de gasto de B`,
      (await page.getByTestId("crafting-coach").getAttribute("data-phase")) === "hold" &&
        (await page.getByTestId("coach-direccion-elegida").getAttribute("data-player-goal")) ===
          goalA &&
        (await page.getByTestId("coach-espera").isVisible()) &&
        (await page.getByTestId("coach-lo-hare").count()) === 0,
    );

    const scopedContracts = await page.evaluate(
      ({ ownerAId, ownerBId, itemId }) => {
        const prefix = "exile-copilot:crafting-coach:v2:";
        const keyA = `${prefix}${encodeURIComponent(ownerAId)}:${encodeURIComponent(itemId)}`;
        const keyB = `${prefix}${encodeURIComponent(ownerBId)}:${encodeURIComponent(itemId)}`;
        return {
          keyA,
          keyB,
          contractA: localStorage.getItem(keyA) ?? "",
          contractB: localStorage.getItem(keyB) ?? "",
        };
      },
      { ownerAId: ownerA.id, ownerBId: ownerB.id, itemId: sharedItem.id },
    );
    check(
      `[${mode}] el navegador guarda dos contratos v2 separados por personaje`,
      scopedContracts.keyA !== scopedContracts.keyB &&
        scopedContracts.contractA.includes(goalA) &&
        !scopedContracts.contractA.includes(goalB) &&
        scopedContracts.contractB.includes(goalB) &&
        !scopedContracts.contractB.includes(goalA),
    );

    // --- 14b. Pieza de subida de nivel: no se manda gastar un Exaltado -----
    const subidaResponse = await context.request.post(`${BASE}/api/import/item-text`, {
      data: { text: REAL_CROSSBOW_TEXT, patch: "0.5.4f" },
    });
    const ballestaSubida = (await subidaResponse.json()).item;
    ballestaSubida.id = "taller-ballesta-subida";
    const perfilSubida = await context.request.post(`${BASE}/api/character`, {
      data: {
        profile: {
          ...profile,
          id: "taller-subida-perfil",
          name: "Aprendiz de subida",
          items: [ballestaSubida, ...profile.items.filter((item) => item.slot !== "weapon")],
        },
      },
    });
    if (!perfilSubida.ok()) {
      throw new Error(`no se pudo guardar el perfil de subida: HTTP ${perfilSubida.status()}`);
    }
    await activateOwner("taller-subida-perfil");
    await page.getByTestId("coach-objeto").waitFor({ timeout: 20000 });
    await abrirPiezaConObjetivo(page, "taller-ballesta-subida", "Quiero más daño de hielo");
    const consejoSubida = page.getByTestId("coach-recomendacion");
    check(
      `[${mode}] una pieza de nivel bajo no recibe un Orbe exaltado: propone cambiar de pieza`,
      (await consejoSubida.getAttribute("data-kind")) === "stop" &&
        (await consejoSubida.innerText()).includes("Guarda el Orbe exaltado") &&
        (await page.getByTestId("coach-evaluacion-base").getAttribute("data-status")) === "change-base" &&
        (await page.getByTestId("coach-evaluacion-base").innerText()).includes("Mejor cambia de pieza"),
    );

    // --- 14c. Inspector de grados y probabilidades por moneda (ES / EN) ---
    const inspectorToggle = page.getByTestId("crafting-inspector-toggle");
    check(
      `[${mode}] el inspector de grados y probabilidades arranca plegado`,
      (await inspectorToggle.isVisible()) &&
        (await inspectorToggle.getAttribute("data-open")) === "false" &&
        (await page.getByTestId("inspector-crafteo").count()) === 0,
    );
    await inspectorToggle.click();
    const inspectorPanel = page.getByTestId("inspector-crafteo");
    await inspectorPanel.waitFor({ timeout: 15000 });
    await page.getByTestId("inspector-huecos").waitFor({ timeout: 15000 });
    const huecosTexto = await page.getByTestId("inspector-huecos").innerText();
    const dpsTexto = await page.getByTestId("inspector-dps-arma").innerText();
    check(
      `[${mode}] el inspector lee grados, huecos libres y DPS a +20 % de calidad`,
      huecosTexto.includes("Prefijos") &&
        huecosTexto.includes("Sufijos") &&
        dpsTexto.includes("DPS del arma") &&
        dpsTexto.includes("+20 % calidad"),
    );
    await page.getByTestId("inspector-orbe-chaos").click();
    const alertaDestructiva = page.getByTestId("inspector-alerta-destructiva");
    await alertaDestructiva.waitFor({ timeout: 10000 });
    check(
      `[${mode}] marcar Orbe del caos activa la alerta roja de crafteo destructivo y augurios compatibles`,
      (await alertaDestructiva.isVisible()) &&
        (await alertaDestructiva.innerText()).includes("borra") &&
        (await page.getByTestId("inspector-augurios").isVisible()),
    );
    await page.getByTestId("inspector-cat-bones").click();
    const primerHueso = inspectorPanel.locator('[data-testid^="inspector-hueso-"]').first();
    await primerHueso.click();
    check(
      `[${mode}] marcar un hueso abisal muestra afijos del Pozo de las Almas sin inventar pesos`,
      (await page.getByTestId("inspector-nota-probabilidades").innerText()).includes("Pozo de las Almas") &&
        !(await inspectorPanel.locator('[data-testid="inspector-mod-candidato"]').first().innerText()).includes("%"),
    );
    await inspectorToggle.click();
    check(
      `[${mode}] el inspector vuelve a plegarse sin romper el recorrido guiado`,
      (await inspectorToggle.getAttribute("data-open")) === "false" &&
        (await page.getByTestId("inspector-crafteo").count()) === 0,
    );

    // --- 15. Recursos y consola ------------------------------------------
    check(`[${mode}] sin peticiones a hosts externos (${externas.length})`, externas.length === 0);
    if (externas.length > 0) console.log("   externas:", externas.slice(0, 5));
    const erroresRelevantes = erroresConsola.filter((e) => !esFaviconAusente(e));
    check(
      `[${mode}] sin errores de consola relevantes (${erroresRelevantes.length})`,
      erroresRelevantes.length === 0,
    );
    if (erroresRelevantes.length > 0) console.log("   consola:", erroresRelevantes.slice(0, 3));
    await context.close();
  } catch (err) {
    console.error(`ERROR en el smoke del taller (${mode}):`, err.message);
    failures += 1;
    total += 1;
  } finally {
    if (browser) await browser.close();
    stopServer(proc);
  }
}

try {
  for (const mode of modes) {
    await runFlow(mode, mode === "prod" ? 7195 : 7194);
  }
} finally {
  removeSmokeTempDir(TEMP_ROOT);
}

console.log(
  `\nCapturas en: ${SHOT_DIR}${UPDATE_SCREENSHOTS ? " (versionadas)" : " (temporal; usa --update-screenshots para actualizar docs/)"}`,
);
console.log(
  failures === 0
    ? `\nTALLER DE CRAFTING: ${total}/${total} COMPROBACIONES PASARON`
    : `\nTALLER DE CRAFTING: ${failures} de ${total} COMPROBACIONES FALLARON`,
);
process.exit(failures === 0 ? 0 : 1);
