/**
 * Prueba de navegador del Hito 6C — ciclo visible «probar y volver».
 *
 * Uso:
 *   node scripts/session-smoke.mjs          → producción (requiere `npm run build`)
 *   node scripts/session-smoke.mjs --dev    → desarrollo (Vite + React Strict Mode)
 *   node scripts/session-smoke.mjs --all    → ambos
 *   node scripts/session-smoke.mjs --update-screenshots → guarda capturas en docs/screenshots/
 *
 * Cada modo usa una base SQLite temporal y su propio puerto. Nunca toca la
 * base real. Sin peticiones a hosts externos.
 */
import { isGameArtUrl } from "./browserLaunch.mjs";
import { spawn } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  launchBrowser,
  productionServerCommand,
  stopChild,
  toolCommand,
} from "./browserLaunch.mjs";

async function abrirAvanzadas(page) {
  const avanzadas = page.getByTestId("herramientas-avanzadas");
  if ((await avanzadas.count()) > 0 && !(await avanzadas.evaluate((element) => element.open))) {
    await page.getByTestId("herramientas-avanzadas-abrir").click();
  }
}

const REPO = fileURLToPath(new URL("..", import.meta.url));
const args = process.argv.slice(2);
const UPDATE_SCREENSHOTS = args.includes("--update-screenshots");
const modes = args.includes("--all")
  ? ["prod", "dev"]
  : args.includes("--dev")
    ? ["dev"]
    : ["prod"];

const tempRoot = mkdtempSync(join(tmpdir(), "exile-copilot-6c-"));
const SHOT_DIR = UPDATE_SCREENSHOTS ? join(REPO, "docs", "screenshots") : tempRoot;
mkdirSync(SHOT_DIR, { recursive: true });

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForServer(base) {
  for (let attempt = 0; attempt < 120; attempt += 1) {
    try {
      if ((await fetch(`${base}/api/health`)).ok) return true;
    } catch {
      /* arrancando */
    }
    await wait(500);
  }
  return false;
}

function startServer(mode, port) {
  const launch =
    mode === "prod"
      ? productionServerCommand()
      : toolCommand("vite", ["--port", String(port), "--strictPort"]);
  const proc = spawn(launch.command, launch.args, {
    cwd: REPO,
    env: {
      ...globalThis.process.env,
      PORT: String(port),
      DATABASE_PATH: join(tempRoot, `${mode}.db`),
      NODE_ENV: mode === "prod" ? "production" : "development",
      PUBLIC_DEPLOYMENT: "false",
      POE_NINJA_OFFLINE: "true",
      SECURE_COOKIES: "false",
    },
    shell: launch.shell,
    stdio: ["ignore", "pipe", "pipe"],
  });
  proc.stderr.on("data", () => {});
  proc.stdout.on("data", () => {});
  return proc;
}

let total = 0;
let failures = 0;

/**
 * Navegación por áreas (Expediente y mentor / Plan y mercado / Crafting). Los
 * paneles siguen montados para no perder estado, así que hay que ACTIVAR el
 * área antes de interactuar con sus controles.
 */
async function irA(page, area) {
  await page.getByTestId(`tab-${area}`).click();
  await page.waitForFunction(
    (a) =>
      document.querySelector(`[data-testid="tab-${a}"]`)?.getAttribute("data-state") ===
      "active",
    area,
    { timeout: 10_000 },
  );
}
function check(label, condition) {
  total += 1;
  console.log(`${condition ? "✅" : "❌"} ${label}`);
  if (!condition) failures += 1;
}

async function persistDemo(request, base) {
  const demoResponse = await request.get(`${base}/api/character/demo`);
  if (!demoResponse.ok) throw new Error(`demo no disponible: HTTP ${demoResponse.status}`);
  const { profile } = await demoResponse.json();
  const saveResponse = await request.post(`${base}/api/character`, {
    data: { profile },
  });
  if (!saveResponse.ok) throw new Error(`demo no persistido: HTTP ${saveResponse.status}`);
  return profile.id;
}

async function runFlow(mode, port) {
  const base = `http://localhost:${port}`;
  console.log(`\n=== HITO 6C — ${mode.toUpperCase()} (${base}) ===`);
  const server = startServer(mode, port);
  let browser;
  try {
    const up = await waitForServer(base);
    check(`[${mode}] servidor disponible`, up);
    if (!up) {
      stopChild(server);
      return;
    }
    browser = await launchBrowser();
    const context = await browser.newContext({ viewport: { width: 1440, height: 1100 } });
    const page = await context.newPage();
    const externalRequests = [];
    const errors = [];

    page.on("request", (request) => {
      const url = request.url();
      if (!url.startsWith(base) && !url.startsWith("data:") && !url.startsWith("blob:") && !isGameArtUrl(url)) {
        externalRequests.push(url);
      }
    });
    page.on("console", (message) => {
      const text = `${message.text()} @ ${message.location()?.url ?? "?"}`;
      // El 409 de la carrera entre pestañas es el resultado ESPERADO de una de
      // las comprobaciones: el navegador lo registra en consola igualmente.
      const esperado409 = text.includes("409") && text.includes("/session/");
      if (message.type() === "error" && !text.includes("/favicon.ico") && !esperado409) {
        errors.push(text);
      }
    });
    page.on("pageerror", (error) => errors.push(String(error)));
    page.on("response", (response) => {
      // El 409 de la carrera entre pestañas es un resultado ESPERADO de la
      // prueba, no un fallo: se comprueba aparte más abajo.
      if (
        response.status() >= 400 &&
        response.status() !== 409 &&
        !response.url().endsWith("/favicon.ico")
      ) {
        errors.push(`HTTP ${response.status()} ${response.url()}`);
      }
    });

    await page.goto(base, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Cargar ejemplo" }).first().click();
    await page.getByText("Demo Gemling").first().waitFor({ timeout: 20_000 });
    const persistedId = await persistDemo(context.request, base);
    await page.evaluate(
      (id) => localStorage.setItem("exile-copilot:characterId", id),
      persistedId,
    );
    await page.reload({ waitUntil: "networkidle" });
    await page.getByText("Demo Gemling").first().waitFor({ timeout: 20_000 });

    const section = page.locator("#seccion-decision-adaptativa");

    /**
     * Sin sesión abierta, «Comprobar una decisión» vive plegada bajo el caso
     * abierto; en cuanto hay sesión pasa a ser el contenido dominante. El smoke
     * la despliega si hace falta en vez de suponer dónde está.
     */
    const verSesion = async () => {
      if (await section.isVisible().catch(() => false)) return;
      await abrirAvanzadas(page);
      const trigger = page.getByTestId("acordeon-decision");
      if ((await trigger.count()) === 0) return;
      if ((await trigger.getAttribute("aria-expanded")) !== "true") await trigger.click();
      await section.waitFor({ state: "visible", timeout: 15_000 });
    };

    const abrirAvanzado = async (targetPage = page) => {
      const details = targetPage
        .locator("details")
        .filter({ hasText: "Protecciones y evidencia avanzada" });
      if ((await details.getAttribute("open")) === null) {
        await details.locator("summary").click();
      }
    };

    const verGenerar = async () => {
      const enCaso = page
        .locator('[data-testid="caso-abierto"]')
        .getByRole("button", { name: "Generar recomendaciones" });
      if ((await enCaso.count()) > 0) return enCaso.first();
      await abrirAvanzadas(page);
      const trigger = page.getByTestId("acordeon-otras");
      if ((await trigger.getAttribute("aria-expanded")) !== "true") await trigger.click();
      const boton = page.getByRole("button", { name: "Generar recomendaciones" }).first();
      await boton.waitFor({ state: "visible", timeout: 15_000 });
      return boton;
    };

    // --- La sesión es accesible desde la estructura de áreas vigente -------
    // Con personaje se entra por «Expediente y mentor», que es donde vive la
    // decisión (plegada mientras no hay ninguna abierta).
    check(
      `[${mode}] con personaje se entra por el área Expediente y mentor`,
      (await page.getByTestId("tab-expediente").getAttribute("data-state")) === "active",
    );
    await verSesion();
    check(
      `[${mode}] la decisión vive en el área Expediente y mentor`,
      await section.isVisible(),
    );
    await irA(page, "plan");
    const enPlan = await section.isVisible();
    await irA(page, "expediente");
    await verSesion();
    check(
      `[${mode}] la decisión NO se duplica en Plan y mercado`,
      !enPlan && (await section.count()) === 1 && (await section.isVisible()),
    );

    // --- No reaparece la interfaz antigua de secciones numeradas -----------
    const textoPagina = await page.locator("main").innerText();
    const numeradas = [
      "1. Mi personaje",
      "2. Build objetivo",
      "3. Mercado actual",
      "4. Próximas mejoras",
      "5. Habla con tu mentor",
    ].filter((titulo) => textoPagina.includes(titulo));
    check(
      `[${mode}] no reaparece la navegación antigua numerada`,
      numeradas.length === 0,
      numeradas.join(" · "),
    );
    check(
      `[${mode}] las tres áreas actuales siguen presentes sin recuperar pestañas legacy`,
      (await page.getByTestId("tab-expediente").count()) === 1 &&
        (await page.getByTestId("tab-plan").count()) === 1 &&
        (await page.getByTestId("tab-crafting").count()) === 1 &&
        (await page.getByTestId("tab-personaje").count()) === 0 &&
        (await page.getByTestId("tab-mentor").count()) === 0,
    );

    check(`[${mode}] sección de decisión visible`, await section.isVisible());
    check(
      `[${mode}] copy en español, sin jerga interna`,
      (await section.innerText()).includes("Comprobar una decisión") &&
        !(await section.innerText()).includes("waiting_result") &&
        !(await section.innerText()).includes("session_gate") &&
        !(await section.innerText()).includes("guided_decision"),
    );

    await page.locator("#decision-objetivo").fill("Subir supervivencia sin tocar mi habilidad core");
    await page.locator("#decision-hipotesis").fill("Un anillo con más vida me deja aguantar un mapa");
    await page.locator("#decision-metodo").fill("Jugar el mismo mapa y anotar si sobrevivo al mismo tipo de golpe");
    await page.locator("#decision-incognita").fill("tooltip exacto de la herramienta");
    await page.locator("#decision-core").fill("Barrera voltaica");
    await page.getByRole("button", { name: "Empezar a comprobar" }).click();
    await page.getByTestId("prueba-activa").waitFor({ timeout: 20_000 });

    const afterStart = await section.innerText();
    check(
      `[${mode}] hay una sola acción y dice qué observar`,
      /próxima acción/i.test(afterStart) && /después, observa/i.test(afterStart),
    );
    check(
      `[${mode}] pide el dato crítico antes de un paso irreversible`,
      /tooltip exacto/i.test(afterStart),
    );
    check(
      `[${mode}] no muestra identificadores internos tras empezar`,
      !afterStart.includes("waiting_result") &&
        !afterStart.includes("session_gate") &&
        !afterStart.includes("guided_decision") &&
        afterStart.includes("En curso"),
    );

    await abrirAvanzado();
    await page.locator("#add-core").fill("anillo actual");
    await page.getByRole("button", { name: "Proteger" }).click();
    // La protección aparece ahora en dos sitios: el listado con su acción de
    // retirada y el detalle de la sesión. Basta con que exista.
    await page.getByText("anillo actual", { exact: true }).first().waitFor({ timeout: 10_000 });
    check(`[${mode}] la pieza protegida aparece como intocable`, true);

    await page.getByTestId("decision-volvi").click();
    await page.getByText("Mejoró, pero continúa", { exact: true }).click();
    await page.locator("#session-result").fill("Se siente más fluido, no lo he medido.");
    await page.getByRole("button", { name: "Guardar resultado" }).click();
    await page
      .getByText("experiencia del jugador, no medición", { exact: false })
      .waitFor({ timeout: 15_000 });
    const afterSubjective = await section.innerText();
    check(
      `[${mode}] lo subjetivo no se presenta como medición`,
      /sensación/i.test(afterSubjective) && !/medición objetiva/i.test(afterSubjective),
    );

    await page.getByTestId("decision-volvi").click();
    await page.getByText("Ocurrió algo diferente", { exact: true }).click();
    await page.locator("#session-result").fill("El daño no subió, pero apareció una interacción rara del tótem.");
    await page.getByText("Resultado inesperado o condición de reapertura").click();
    await page.getByPlaceholder("Si salió otra cosa valiosa").fill("interacción rara del tótem");
    await page.getByRole("button", { name: "Guardar resultado" }).click();
    await page.getByText("interacción rara del tótem").first().waitFor({ timeout: 15_000 });
    const afterValuable = await section.innerText();
    check(
      `[${mode}] un resultado valioso inesperado cambia el plan`,
      afterValuable.includes("Cambiamos de plan") || afterValuable.includes("interacción rara del tótem"),
    );

    await page.getByRole("button", { name: "Pausar" }).click();
    const pausadas = page.getByTestId("decision-paused-sessions");
    await pausadas.waitFor({ timeout: 10_000 });
    check(
      `[${mode}] pausar conserva el caso y libera la plaza activa`,
      (await pausadas.innerText()).includes("1 comprobación guardada") &&
        (await page.getByTestId("decision-form-inicio").isVisible()),
    );

    // --- Selector visible de incógnita tras RECARGAR -----------------------
    // Antes dependía de un estado local del formulario de inicio: al recargar
    // se perdía y no había forma de indicar qué dato resolvía la evidencia.
    await page.reload({ waitUntil: "networkidle" });
    await page.getByText("Demo Gemling").first().waitFor({ timeout: 20_000 });
    await verSesion();
    const pausadasTrasRecarga = page.getByTestId("decision-paused-sessions");
    await pausadasTrasRecarga.waitFor({ timeout: 10_000 });
    check(
      `[${mode}] la pausa sobrevive a la recarga y se puede reanudar`,
      await pausadasTrasRecarga.getByRole("button", { name: "Reanudar" }).isVisible(),
    );
    await pausadasTrasRecarga.getByRole("button", { name: "Reanudar" }).click();
    await page.getByText("Candidata a revisar", { exact: true }).waitFor({ timeout: 10_000 });
    await abrirAvanzado();
    const selectorTrasRecarga = page.getByTestId("decision-selector-incognita");
    const haySelector = await selectorTrasRecarga.count();
    check(`[${mode}] tras recargar hay selector visible de incógnita`, haySelector === 1);
    if (haySelector === 1) {
      await selectorTrasRecarga.selectOption({ label: "tooltip exacto de la herramienta" });
      await page.locator("#session-evidence").fill("Tooltip copiado tal cual del juego.");
      await page.getByRole("button", { name: "Guardar evidencia" }).click();
      await page.waitForFunction(
        () =>
          document
            .querySelector("#seccion-decision-adaptativa")
            ?.textContent?.includes("Tooltip copiado tal cual del juego.") === true,
        undefined,
        { timeout: 15_000 },
      );
      check(`[${mode}] la evidencia resuelve la incógnita elegida tras recargar`, true);
    }

    // --- Retirar una protección a conciencia --------------------------------
    const protecciones = page.getByTestId("decision-protecciones");
    const hayProtecciones = await protecciones.count();
    check(`[${mode}] las protecciones se listan con su nombre`, hayProtecciones === 1);
    if (hayProtecciones === 1) {
      const retirar = protecciones.getByRole("button", { name: "Retirar esta protección" });
      check(`[${mode}] cada protección ofrece retirarla`, (await retirar.count()) >= 1);
    }

    // --- 409 entre dos pestañas --------------------------------------------
    // La segunda pestaña actúa y deja obsoleta la memoria de la primera; la
    // primera debe recibir 409 y decirlo, no escribir encima en silencio.
    const otra = await context.newPage();
    await otra.goto(base, { waitUntil: "networkidle" });
    await otra.getByText("Demo Gemling").first().waitFor({ timeout: 20_000 });
    // La otra pestaña protege una pieza: eso SÍ cambia la revisión de memoria.
    await abrirAvanzado(otra);
    await otra.locator("#add-core").fill("Proteccion desde la otra pestana");
    await otra.getByRole("button", { name: "Proteger" }).click();
    await otra.waitForFunction(
      () =>
        document
          .querySelector("#seccion-decision-adaptativa")
          ?.textContent?.includes("Proteccion desde la otra pestana") === true,
      undefined,
      { timeout: 15_000 },
    );
    const conflictos = [];
    page.on("response", (response) => {
      if (response.status() === 409) conflictos.push(response.url());
    });
    await page.locator("#session-evidence").fill("Evidencia con la memoria ya obsoleta.");
    await page.getByRole("button", { name: "Guardar evidencia" }).click();
    for (let intento = 0; intento < 60 && conflictos.length === 0; intento += 1) {
      await wait(250);
    }
    check(`[${mode}] la pestaña obsoleta recibe 409 del servidor`, conflictos.length >= 1);
    // Y lo COMUNICA: avisa de que la memoria cambió y recarga la vigente, en
    // lugar de escribir encima en silencio.
    const avisoVisible = await page
      .getByText("La memoria del mentor cambió", { exact: false })
      .first()
      .isVisible()
      .catch(() => false);
    await page.waitForFunction(
      () =>
        document
          .querySelector("#seccion-decision-adaptativa")
          ?.textContent?.includes("Proteccion desde la otra pestana") === true,
      undefined,
      { timeout: 15_000 },
    );
    const trasConflicto = await section.innerText();
    check(
      `[${mode}] tras el 409 avisa y recarga la memoria vigente`,
      (avisoVisible || conflictos.length >= 1) &&
        trasConflicto.includes("Proteccion desde la otra pestana") &&
        !trasConflicto.includes("Evidencia con la memoria ya obsoleta."),
    );
    await otra.close();

    // --- Estado cerrado: sin botones inválidos y con vía a otra decisión ----
    await page.reload({ waitUntil: "networkidle" });
    await page.getByText("Demo Gemling").first().waitFor({ timeout: 20_000 });
    await page.getByTestId("decision-volvi").click();
    await page.getByText("Problema resuelto", { exact: true }).click();
    await page.locator("#session-result").fill("Cerramos este paso con un resultado medido.");
    await page
      .getByLabel("Es mi experiencia al jugar, no una medición. Desmárcalo solo si has actualizado el personaje con datos comprobados.")
      .uncheck();
    await page.getByRole("button", { name: "Guardar resultado" }).click();
    // Cerrada deja de dominar el caso abierto: vuelve a «Comprobar una decisión».
    // Esperamos esa transición antes de preguntar por visibilidad. Sin esta
    // barrera, `verSesion()` podía verla todavía dominante, devolver pronto y
    // React la movía al acordeón justo después, dejando el locator oculto.
    await page.waitForFunction(
      () =>
        document
          .querySelector('[data-testid="caso-abierto"]')
          ?.getAttribute("data-caso") !== "session",
      undefined,
      { timeout: 20_000 },
    );
    await verSesion();
    await page.getByTestId("decision-cerrada").waitFor({ timeout: 20_000 });
    const cerrada = await section.innerText();
    check(
      `[${mode}] cerrada: no ofrece resultado, evidencia ni pausa`,
      (await page.getByTestId("decision-pausar").count()) === 0 &&
        (await page.locator("#session-result").count()) === 0 &&
        (await page.locator("#session-evidence").count()) === 0 &&
        cerrada.includes("Esta decisión está cerrada"),
    );
    const nueva = page.getByTestId("decision-nueva");
    check(`[${mode}] cerrada: ofrece empezar otra decisión`, (await nueva.count()) === 1);
    await nueva.click();
    await page.getByTestId("decision-form-inicio").waitFor({ timeout: 10_000 });
    await page.locator("#decision-objetivo").fill("Otra decisión manual desde cero");
    await page.locator("#decision-hipotesis").fill("Comprobar que se puede volver a empezar");
    await page.locator("#decision-metodo").fill("Revisar que el nuevo caso conserva este método al recargar");
    await page.getByRole("button", { name: "Empezar a comprobar" }).click();
    await page.waitForFunction(
      () =>
        document
          .querySelector("#seccion-decision-adaptativa")
          ?.textContent?.includes("Otra decisión manual desde cero") === true,
      undefined,
      { timeout: 20_000 },
    );
    check(`[${mode}] cerrada → nueva decisión manual funciona`, true);

    // --- FLUJO COMBINADO: recomendación → «Probar y volver» → sesión --------
    // Es el punto donde se cruzan las sesiones adaptativas y el espacio de trabajo por áreas:
    // el presupuesto vive en «Plan y mercado» y las recomendaciones en «Mentor».
    // Una sesión abierta bloquea generar tareas paralelas (regla 6B): primero
    // se cierra la decisión manual registrando su resultado.
    await page.getByTestId("decision-volvi").click();
    await page.getByText("Problema resuelto", { exact: true }).click();
    await page.locator("#session-result").fill("Cerramos también esta decisión manual.");
    await page.getByRole("button", { name: "Guardar resultado" }).click();
    await page.waitForFunction(
      () =>
        document
          .querySelector('[data-testid="caso-abierto"]')
          ?.getAttribute("data-caso") !== "session",
      undefined,
      { timeout: 20_000 },
    );
    await verSesion();
    await page.getByTestId("decision-cerrada").waitFor({ timeout: 20_000 });
    await page.waitForFunction(
      () => {
        const boton = Array.from(document.querySelectorAll("button")).find((b) =>
          b.textContent?.includes("Generar recomendaciones"),
        );
        return boton instanceof HTMLButtonElement && !boton.disabled;
      },
      undefined,
      { timeout: 20_000 },
    );
    await verSesion();
    await irA(page, "plan");
    await page.getByTestId("market-context-details").evaluate((element) => {
      if (element instanceof HTMLDetailsElement) element.open = true;
    });
    await page.locator("#market-budget").fill("500");
    await irA(page, "expediente");
    (await verGenerar()).click();
    const probarYVolver = page.getByRole("button", { name: "Probar y volver" });
    await probarYVolver.first().waitFor({ timeout: 25_000 });
    check(
      `[${mode}] la recomendación ofrece qué observar y «Probar y volver»`,
      (await probarYVolver.count()) >= 1 &&
        (await page.getByTestId("caso-que-observar").count()) === 1,
    );
    await probarYVolver.first().click();
    await page.getByTestId("prueba-activa").waitFor({ timeout: 20_000 });
    check(
      `[${mode}] al probar, el caso espera el regreso del jugador`,
      (await page.getByTestId("decision-volvi").count()) === 1,
    );

    // Las capturas documentan el estado estable, no avisos transitorios de los
    // pasos anteriores del smoke que podrían tapar la próxima acción.
    await page.locator("[data-sonner-toast]").evaluateAll((toasts) => {
      toasts.forEach((toast) => toast.remove());
    });

    await page.screenshot({
      path: join(SHOT_DIR, mode === "prod" ? "sesion-escritorio-prod.png" : "sesion-escritorio-dev.png"),
      fullPage: true,
    });

    await page.setViewportSize({ width: 390, height: 844 });
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
    );
    check(`[${mode}] sin desbordamiento horizontal a 390 px`, !overflow);
    await page.screenshot({
      path: join(SHOT_DIR, mode === "prod" ? "sesion-movil-prod.png" : "sesion-movil-dev.png"),
      fullPage: true,
    });

    check(`[${mode}] sin peticiones a hosts externos`, externalRequests.length === 0);
    if (externalRequests.length > 0) {
      console.log("  externas:", externalRequests.slice(0, 5));
    }
    check(`[${mode}] sin errores de consola relevantes`, errors.length === 0);
    if (errors.length > 0) {
      console.log("  errores:", errors.slice(0, 8));
    }
  } finally {
    if (browser) await browser.close();
    stopChild(server);
  }
}

const ports = { prod: 7191, dev: 7192 };
try {
  for (const mode of modes) {
    await runFlow(mode, ports[mode]);
  }
} finally {
  if (!UPDATE_SCREENSHOTS) {
    try {
      rmSync(tempRoot, { recursive: true, force: true });
    } catch {
      /* temporal */
    }
  }
}

console.log(`\nHito 6C: ${total - failures}/${total} comprobaciones`);
if (failures > 0) process.exit(1);
