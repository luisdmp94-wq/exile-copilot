import { ELEMENT_LABEL, ONE_TRY_SHORT, ONE_TRY_TEXT, ailmentText, sinceLine, type AtlasView, type BossCard, type BossLine, type Since, type TodoRow } from "./endgame";
import { stageName } from "./progress";
import { guideEndTexts, resistanceLine, unseenSentence, type ResistStage, type RewardRow, type StepView } from "./run";
import type { Settings } from "./settings";
import { stepLines, withoutBossName } from "./stepText";

interface OverlayState {
  view: StepView;
  settings: Settings;
  showSummary: boolean;
  /** Con qué habilidad se miden las piezas; null si aún no hay build. */
  gearSkill: string | null;
  showResistances: boolean;
  showSettings: boolean;
  /** El personaje al que se le apunta la partida, si el registro ya lo ha nombrado. */
  character: string | null;
  problem: string | null;
  /** Una tecla que ya usa otro programa. Se dice, pero no tapa nada: lo demás sigue funcionando. */
  keyProblem: string | null;
  /** El repaso de Client.txt en marcha, del 0 al 100; null si ya acabó. */
  replaying: number | null;
  /** La versión de la ventanita, si es la instalada, y la nueva que espera a que se cierre. */
  version: string;
  installed: boolean;
  updateReady: string | null;
  /** Enseñar el cartel de versión nueva (no, si el jugador ya dijo «luego»). */
  updateNotice: boolean;
  /** La versión que se está bajando y cuánto lleva (0-100); null si no se baja nada. */
  updateDownloading: { version: string; percent: number } | null;
  /** Se está mirando ahora si hay versión nueva, y cómo y cuándo acabó la última vez. */
  updateChecking: boolean;
  updateChecked: { ok: boolean; at: number } | null;
  waitingForGame: boolean;
  /**
   * Lo que la ventanita acaba de hacer a petición del jugador; se va solo. `off`: la orden que
   * apaga para siempre el aviso que se acaba de quitar («Quitado. no avisar más»).
   */
  flash: { text: string; off: string | null; offLabel: string | null; step?: boolean } | null;
  /** La ficha del jefe del mapa donde estás; null si no se sabe su jefe o está apagada. */
  card: BossCard | null;
  /** Lo que aconseja el Mentor al personaje pegado desde la web (hasta tres). */
  todo: TodoRow[];
  /** La guía del atlas, en la guarida; null en cualquier otro sitio. */
  atlas: AtlasView | null;
  /** El personaje pegado; `auto`: vino de la web y se pone al día solo; `since`: el último cambio de sus números. */
  linked: { name: string; level: number | null; day: string; auto: boolean; since: Since | null } | null;
  /** «Traer mi personaje»: ofrecerlo, esperando a que se elija en la web, o nada. */
  bring: "ofrecer" | "esperando" | null;
}

declare global {
  interface Window {
    ventanita: {
      onState: (callback: (state: OverlayState) => void) => void;
      reportSize: (height: number, width: number) => void;
      grip: (over: boolean) => void;
      drag: (phase: "inicio" | "fin") => void;
      action: (name: string, value?: string) => void;
    };
  }
}

const byId = (id: string) => document.getElementById(id)!;

/**
 * El texto del paso, una frase por línea: se lee de un vistazo en mitad de una
 * pelea. El tipo de daño del jefe va de su color. Con una sola frase no hay
 * nada que partir y se queda como siempre.
 */
function drawStepText(text: string): void {
  const lines = stepLines(text);
  const box = byId("ahora");
  box.classList.toggle("frases", lines.length > 1);
  box.replaceChildren(
    ...lines.map((pieces) => {
      const line = document.createElement("div");
      line.className = "frase";
      for (const piece of pieces) {
        if (!piece.element) {
          line.append(piece.text);
          continue;
        }
        const mark = document.createElement("span");
        mark.className = `dano ${piece.element}`;
        mark.textContent = piece.text;
        line.append(mark);
      }
      // Un espacio al final: en la vista compacta las frases van seguidas.
      line.append(" ");
      return line;
    }),
  );
}

function setText(id: string, text: string | null): void {
  const element = byId(id);
  element.textContent = text ?? "";
  element.hidden = !text;
}

const ROW_MARK: Record<RewardRow["state"], string> = { cogida: "✓", falta: "○", pisada: "?", dejada: "○", pendiente: "·" };
const ROW_NOTE: Record<RewardRow["state"], string> = {
  cogida: "",
  falta: "aún no la tienes",
  pisada: "",
  dejada: "te la dejaste",
  pendiente: "más adelante",
};

function rewardLine(state: RewardRow["state"], rewardText: string, where: string): HTMLLIElement {
  const item = document.createElement("li");
  item.className = state;
  const mark = document.createElement("span");
  mark.className = "marca";
  mark.textContent = ROW_MARK[state];
  const reward = document.createElement("span");
  reward.className = "premio";
  reward.textContent = rewardText;
  const zone = document.createElement("span");
  zone.className = "donde";
  zone.textContent = where;
  item.append(mark, reward, zone);
  return item;
}

/** «sáltate a el Horror» → «sáltate al Horror». */
function skipSentence(target: string): string {
  return target.startsWith("el ") ? `Ruta rápida: sáltate al ${target.slice(3)}.` : `Ruta rápida: sáltate a ${target}.`;
}

function line(mark: string, text: string, className = ""): HTMLLIElement {
  const item = document.createElement("li");
  item.className = className;
  const sign = document.createElement("span");
  sign.className = "marca";
  sign.textContent = mark;
  const body = document.createElement("span");
  body.textContent = text;
  item.append(sign, body);
  return item;
}

/** «Habilidad nv. 5: tras el verdugo» → «Gema de habilidad nv. 5: tras el verdugo». */
function gemSentence(gem: string): string {
  return /^(Habilidad|Asistencia|Espíritu)/.test(gem) ? `Gema de ${gem.charAt(0).toLowerCase()}${gem.slice(1)}` : `Gema: ${gem}`;
}

/** Lo que la zona da de más: sus gemas fijas y el jefe que te puedes saltar. */
function drawExtras(view: StepView, route: Settings["route"]): void {
  const gems = view.gems.map((gem) => line("◆", gemSentence(gem)));
  // Con la ruta completa el opcional tiene su fila con casilla (`draw`), no una línea aquí.
  const skip = view.skip && route === "rapida" ? [line("»", skipSentence(view.skip), "saltar")] : [];
  const needs = view.needs ? [line("!", view.needs, "falta")] : [];
  // Un punto, no un circulito: el circulito parecía una casilla y no se podía pulsar.
  const notes = view.notes.map((note) => line("•", note));
  byId("extras").replaceChildren(...needs, ...gems, ...skip, ...notes);
}

/** La tabla «Resistencias por acto»: lo que quita el juego, lo que tienes que leer en la hoja y lo que da el equipo. */
function drawResistances(stages: ResistStage[]): void {
  const cell = (text: string, className = "") => {
    const box = document.createElement("span");
    box.className = className;
    box.textContent = text;
    return box;
  };
  byId("resist-tabla").replaceChildren(
    cell(""),
    cell("te quita", "cab"),
    cell("en tu hoja", "cab"),
    cell("que dé tu equipo", "cab"),
    ...stages.flatMap((stage) => {
      const mark = stage.now ? "ahora" : "";
      return [
        cell(stage.label, `tramo ${mark}`),
        cell(stage.penalty > 0 ? `−${stage.penalty} %` : "nada", mark),
        cell(`${stage.sheet} %`, mark),
        cell(`${stage.gear} %`, `equipo ${mark}`),
      ];
    }),
  );
}

function drawSummary(view: StepView): void {
  byId("lista").replaceChildren(
    ...view.rewards.map((row) =>
      rewardLine(
        row.state,
        row.reward,
        [row.zone, row.optional ? "opcional" : "", row.partial ? `llevas ${row.partial}` : ROW_NOTE[row.state]].filter(Boolean).join(" · "),
      ),
    ),
  );
  byId("resumen-titulo").textContent = `${stageName(view.act)}: lo que da algo para siempre`;
  // Lo que quedó sin coger en los actos de antes: sigue ahí, se puede volver a por ello.
  // La lista se corta para que la ventana no se salga de su alto: lo primero es lo más antiguo.
  const shown = view.missedBefore.slice(0, MAX_MISSED_ROWS);
  const hidden = view.missedBefore.length - shown.length;
  byId("antes-titulo").hidden = view.missedBefore.length === 0;
  byId("antes").replaceChildren(
    ...shown.map((item) => rewardLine("dejada", item.reward, `${item.zone} · ${stageName(item.act).toLowerCase()}`)),
    ...(hidden > 0 ? [line("…", `y ${hidden} más`, "resto")] : []),
  );
  const unseen = byId("sin-ver");
  unseen.hidden = view.unseenActs.length === 0;
  unseen.textContent = unseenSentence(view.unseenActs);
}

const MAX_MISSED_ROWS = 6;

/** «físico y caos», cada tipo de su color, dentro de `into`. */
function appendDamage(into: HTMLElement, damage: BossLine["damage"], joiner: "y" | ","): void {
  damage.forEach((kind, at) => {
    if (at > 0) into.append(joiner === "y" && at === damage.length - 1 ? " y " : ", ");
    const mark = document.createElement("span");
    mark.className = `dano ${kind}`;
    mark.textContent = ELEMENT_LABEL[kind];
    into.append(mark);
  });
}

const span = (className: string, text = ""): HTMLSpanElement => {
  const element = document.createElement("span");
  element.className = className;
  element.textContent = text;
  return element;
};

/**
 * La ficha del jefe: como mucho tres líneas. Con un jefe, su nombre, con qué
 * pega y cómo vas. Con dos, una línea por jefe («Nombre: físico, caos») y cómo vas.
 * En los mapas que se pueden fallar, una línea más: si mueres, pierdes el mapa.
 */
function drawCard(card: BossCard | null): void {
  byId("ficha").hidden = !card;
  if (!card) return;
  const [first, second] = [byId("ficha-1"), byId("ficha-2")];
  if (card.bosses.length === 1) {
    const boss = card.bosses[0]!;
    first.replaceChildren(span("jefe-nombre jefe-unico", boss.name));
    const hits = span("jefe-dano", "Pega con ");
    appendDamage(hits, boss.damage, "y");
    const also = ailmentText(boss.ailments);
    second.replaceChildren(hits, ...(also ? [span("suave", `· ${also}`)] : []));
  } else {
    const row = (boss: BossLine, extra: string) => {
      const hits = span("jefe-dano");
      appendDamage(hits, boss.damage, ",");
      return [span("jefe-nombre", `${boss.name}:`), hits, ...(extra ? [span("suave", extra)] : [])];
    };
    first.replaceChildren(...row(card.bosses[0]!, ""));
    second.replaceChildren(...row(card.bosses[1]!, card.more > 0 ? `y ${card.more} más` : ""));
  }
  const verdict = byId("ficha-veredicto");
  verdict.hidden = !card.verdict;
  verdict.className = card.verdict?.tone ?? "";
  verdict.textContent = card.verdict ? `${card.verdict.tone === "bien" ? "✓" : "⚠"} ${card.verdict.text}` : "";
  const oneTry = byId("ficha-aviso");
  oneTry.hidden = !card.oneTry;
  oneTry.textContent = ONE_TRY_TEXT;
}

/** Una fila con casilla que manda `action` con su `id`. */
function taskRow(done: boolean, action: string, id: string, body: HTMLElement, closeAction: string | null, closeTitle = ""): HTMLLIElement {
  const item = document.createElement("li");
  item.className = done ? "hecha" : "";
  const box = span(done ? "casilla hecha" : "casilla", done ? "✓" : "");
  box.dataset.raton = "";
  box.dataset.accion = action;
  box.dataset.id = id;
  item.append(box, body);
  if (closeAction) {
    const close = span("cerrar", "✕");
    close.dataset.raton = "";
    close.dataset.accion = closeAction;
    close.dataset.id = id;
    close.title = closeTitle;
    item.append(close);
  }
  return item;
}

function drawTodo(todo: TodoRow[], linkedLevel: number | null = null, nowLevel: number | null = null): void {
  byId("mentor").hidden = todo.length === 0;
  if (todo.length === 0) return;
  // Si el personaje traído es de un nivel anterior, se dice: los consejos son de entonces.
  byId("mentor-titulo").textContent =
    linkedLevel !== null && nowLevel !== null && nowLevel > linkedLevel ? `El Mentor te aconsejaba (a nivel ${linkedLevel}; ponlo al día en ⚙):` : "El Mentor te aconseja:";
  byId("mentor-lista").replaceChildren(
    ...todo.map((row) => {
      const body = span("cuerpo", row.text);
      body.title = row.text;
      return taskRow(false, "pendiente-hecha", row.id, body, "pendiente-callar", "No avisar más de esto");
    }),
  );
}

function drawAtlas(atlas: AtlasView | null): void {
  byId("sigue-atlas").hidden = !atlas;
  byId("atlas").hidden = !atlas;
  if (!atlas) return;
  byId("sigue-atlas-texto").textContent = atlas.next;
  byId("atlas-titulo").textContent = `Misiones del atlas · ${atlas.doneCount} de ${atlas.rows.length} · se marcan a mano`;
  // Las hechas, al final y en una línea: lo que queda por hacer es lo que se lee.
  const rows = [...atlas.rows.filter((row) => !row.done), ...atlas.rows.filter((row) => row.done)];
  byId("atlas-lista").replaceChildren(
    ...rows.map((row) => {
      const body = span("cuerpo");
      body.append(span("nombre", row.name));
      if (row.place) body.append(span("lugar", ` · ${row.place}`));
      if (row.gives && !row.done) body.append(span("da", row.gives));
      return taskRow(row.done, "atlas", row.id, body, null);
    }),
  );
}

/** «3-12»: el día en que se copió el personaje, sin el año. */
const shortDay = (day: string) => `${Number(day.slice(8, 10))}-${Number(day.slice(5, 7))}`;

/**
 * «A Likewow le faltan 3 recompensas para siempre», el título de la lista. Lleva
 * el nombre del personaje de esa partida: recién entrado al juego aún no se sabe
 * con cuál juegas, y así la frase es verdad aunque estés con otro. Sin nombre,
 * «Te faltan».
 */
function missingCount(count: number, character: string | null): string {
  const who = character ? `A ${character} le` : "Te";
  return `${who} falta${count === 1 ? "" : "n"} ${count} recompensa${count === 1 ? "" : "s"} para siempre`;
}

/**
 * Lo mismo en la línea minimizada, con la palabra de la campaña: «· 2 pendientes»,
 * o «· Likewow: 2 pendientes» donde aún no se sabe con quién juegas. Corto a
 * propósito: «le faltan 2 para siempre» no cabía y se leía como si ya no tuvieran arreglo.
 */
function pendingCount(count: number, character: string | null): string {
  return `· ${character ? `${character}: ` : ""}${count} pendiente${count === 1 ? "" : "s"}`;
}

/** Los ajustes: se marca lo elegido para que se vea de un vistazo. */
function drawSettings(settings: Settings): void {
  const chosen: Record<string, string> = {
    ruta: settings.route,
    tamano: settings.size,
    fondo: settings.opacity,
    "craft-tecla": settings.craftKey,
    "craft-idioma": settings.craftLang,
    "pieza-tecla": settings.gearKey,
  };
  document.querySelectorAll<HTMLElement>("[data-ajuste]").forEach((group) => {
    group.querySelectorAll<HTMLElement>("[data-valor]").forEach((button) => {
      button.classList.toggle("activo", button.dataset.valor === chosen[group.dataset.ajuste ?? ""]);
    });
  });
  const toggle = (id: string, label: string, on: boolean) => {
    byId(id).classList.toggle("activo", on);
    byId(id).textContent = on ? `✓ ${label}` : label;
  };
  toggle("ajuste-compacta", "Compacta", settings.compact);
  toggle("ajuste-solo-juego", "Solo con PoE2 delante", settings.onlyWithGame);
  toggle("ajuste-al-morir", "Ayuda al morir", settings.deathHelp);
  toggle("ajuste-av-resistencias", "Resistencias", settings.resistNotice);
  toggle("ajuste-av-linea-resistencias", "Resistencias por acto", settings.resistLine);
  toggle("ajuste-av-dejado", "Lo que te dejas", settings.leftNotice);
  toggle("ajuste-av-pendiente", "Pendiente", settings.pendingLine);
  toggle("ajuste-av-ficha", "Ficha del jefe", settings.bossCard);
  toggle("ajuste-av-mentor", "Pendientes del Mentor", settings.mentorTodo);
  toggle("ajuste-av-nivel", "Pasiva al subir de nivel", settings.levelLine);
  toggle("ajuste-av-atlas", "Guía del atlas", settings.atlasGuide);
  toggle("ajuste-craft-activo", "Inspector", settings.craftInspector);
  toggle("ajuste-versiones", "Buscar versiones nuevas", settings.autoUpdate);
}

/** Qué versión es y, si ya hay una nueva bajada, que se pone sola al cerrar. */
function drawVersion(state: OverlayState): void {
  // Abierta desde la carpeta del código no se actualiza sola: el botón sobra.
  byId("ajuste-versiones").hidden = !state.installed;
  // «Buscar ahora»: solo donde se buscan versiones, y no si ya hay una bajada o bajándose.
  const busy = state.updateChecking || state.updateDownloading !== null;
  byId("buscar-version").hidden = !state.installed || !state.settings.autoUpdate || state.updateReady !== null || busy;
  const hour = (at: number) => new Date(at).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
  const checked = state.updateChecked;
  byId("version").textContent = state.updateReady
    ? `Versión ${state.version}. La ${state.updateReady} ya está bajada: se instala sola al cerrar el overlay.`
    : !state.installed
      ? `Versión ${state.version}, abierta desde el código: se actualiza al compilar.`
      : state.updateDownloading
        ? `Versión ${state.version}. Bajando la ${state.updateDownloading.version}… ${state.updateDownloading.percent} %`
        : state.updateChecking
          ? `Versión ${state.version}. Mirando si hay otra…`
          : !state.settings.autoUpdate || !checked
            ? `Versión ${state.version}.`
            : checked.ok
              ? `Versión ${state.version}. Es la última (mirado a las ${hour(checked.at)}).`
              : `Versión ${state.version}. No he podido mirar si hay otra (a las ${hour(checked.at)}); lo intento cada diez minutos.`;
}

function levelText(view: StepView, character: string | null): string | null {
  if (view.areaLevel === null) return null;
  const you = view.charLevel === null ? "" : ` · ${character ?? "tú"} ${view.charLevel}`;
  return `zona nv ${view.areaLevel}${you}`;
}

/** «Pendiente: +20 de vida · Mansión de Ogham (acto 1)»; con varias, cuántas y cómo verlas. */
function pendingText(pending: StepView["pending"]): string {
  const only = pending[0]!;
  return pending.length === 1
    ? `${only.reward} · ${only.zone} (${stageName(only.act).toLowerCase()})`
    : `${pending.length} recompensas para siempre · Ctrl+Alt+R`;
}

/** Minimizada: por debajo de este ancho, de la zona hecha no se lee nada útil. */
const TOO_SHORT_PX = 48;

function draw(state: OverlayState): void {
  const { view, settings } = state;
  const outside = view.outside && !state.showSummary;
  /** Todo lo comprobable de la zona está hecho: lo que importa ya es adónde vas. */
  const done = !outside && view.ready === true;
  const body = document.body;
  body.className = [
    settings.compact ? "compacta" : "",
    `fondo-${settings.opacity}`,
    outside ? "fuera" : "",
    state.showSummary ? "con-resumen" : "",
    state.showSettings ? "con-ajustes" : "",
    state.showResistances && view.resistStages.length > 0 ? "con-resistencias" : "",
    settings.minimized ? "minimizada" : "",
    done ? "hecha" : "",
  ]
    .filter(Boolean)
    .join(" ");

  // Minimizada: lo justo para saber dónde estás. Con la zona hecha, adónde vas:
  // «✓ La excavación → Ngakanu». Si no cabe, se recorta la zona hecha, no la siguiente.
  const pos = byId("pos");
  // Mientras repasa Client.txt lo que se ve es la partida de antes: se dice, para que no parezca colgada.
  const replayText = state.replaying === null ? null : `Repasando Client.txt… ${state.replaying} %`;
  const goingTo = settings.minimized && done && !replayText ? view.next : null;
  // El final del juego. Mientras se repasa el registro o hay un problema no se dice: la partida que se ve es la de antes.
  const calm = !state.problem && !replayText && !state.showSummary;
  const card = calm ? state.card : null;
  drawCard(card);
  drawTodo(calm ? state.todo : [], state.linked?.level ?? null, view.charLevel);
  drawAtlas(calm ? state.atlas : null);
  // En la guarida, con la campaña atrás: lo que quedó sin coger para siempre.
  // Mientras se repasa el registro no se dice: la partida que se ve es la de antes.
  // También al acabar el último paso de la campaña: es cuando se decide si volver a por ello.
  const finished = view.campaignDone && !state.showSummary;
  const missing = (outside || finished) && !state.problem && !replayText ? (view.restMissing ?? []) : [];
  // Lo que quedó sin coger atrás, mientras sigue en la campaña: un recordatorio fijo que se puede apagar.
  const pending = settings.pendingLine && !outside && !state.problem && !replayText && !state.showSummary ? view.pending : [];
  // Queda una recompensa o un jefe de los que el juego no avisa: la zona no lleva ✓, no se sabe si está.
  const rewardOpen =
    (view.reward !== null && !view.reward.checked && !view.reward.auto) ||
    (view.boss !== null && !view.boss.dead && !view.boss.auto);
  if (replayText && settings.minimized) {
    pos.textContent = replayText;
    pos.className = "";
  } else if (goingTo) {
    const here = document.createElement("span");
    here.className = "ya";
    here.textContent = rewardOpen ? view.zone : `✓ ${view.zone}`;
    const there = document.createElement("span");
    there.className = "va";
    there.textContent = `→ ${goingTo.zone}`;
    pos.replaceChildren(here, there);
    pos.className = "listo con-luego";
    // Si la siguiente es tan larga que de la zona hecha solo quedarían dos letras («✓ L…»),
    // se deja el ✓ solo: se lee mejor y la siguiente gana sitio.
    if (!rewardOpen && here.scrollWidth > here.clientWidth && here.clientWidth < TOO_SHORT_PX) {
      here.textContent = "✓";
      here.classList.add("solo");
    }
  } else if (settings.minimized && !outside && !finished) {
    // «Zona · 8/13»: si el nombre no cabe se recorta el nombre, no la cuenta.
    const here = document.createElement("span");
    here.className = "ya";
    here.textContent = `${view.ready && !rewardOpen ? "✓ " : ""}${view.zone}`;
    const count = document.createElement("span");
    count.className = "cuenta";
    count.textContent = `· ${view.number}/${view.total}`;
    pos.replaceChildren(here, count);
    if (pending.length > 0) {
      const behind = document.createElement("span");
      behind.className = "atras";
      behind.textContent = `· ${pending.length} pendiente${pending.length === 1 ? "" : "s"}`;
      pos.append(behind);
    }
    pos.className = done ? "listo con-cuenta" : "con-cuenta";
  } else if (settings.minimized && outside && card) {
    // En un mapa con jefe conocido: «Tierney: físico», el nombre sin su título. Si no cabe se recorta el nombre, no el daño.
    const boss = card.bosses[0]!;
    // Los jefes se cuentan todos, también los que no caben en la ficha: en Las islas de jade son tres.
    const here = span("ya", `${card.bosses.length > 1 ? `${card.bosses.length + card.more} jefes` : boss.name.split(",")[0]!}:`);
    const hits = span("dano-corto");
    appendDamage(hits, card.damage, ",");
    pos.replaceChildren(here, hits);
    if (card.verdict && card.verdict.tone !== "bien") pos.append(span(card.verdict.tone === "mal" ? "ojo mal" : "ojo", "⚠"));
    // El mapa se puede fallar: se dice siempre, también minimizada. No se recorta.
    if (card.oneTry) pos.append(span("un-intento", ONE_TRY_SHORT));
    pos.className = "con-cuenta";
  } else if (settings.minimized && outside && state.atlas?.nextShort) {
    // En la guarida, ya en mapas: «Atlas: Legado de los precursores». El nombre de la guía va
    // delante y no se recorta; si no cabe, se recorta la misión. Lo pendiente de la campaña, detrás.
    pos.replaceChildren(span("etq-atlas", state.atlas.shortLabel), span("va", state.atlas.nextShort));
    if (missing.length > 0) pos.append(span("atras", pendingCount(missing.length, null)));
    pos.className = "con-cuenta";
  } else if (settings.minimized) {
    // Fuera de la campaña o con ella acabada: «En tu guarida · Likewow: 2 pendientes».
    // Si no cabe se recorta el sitio, no la cuenta.
    const here = document.createElement("span");
    here.className = "ya";
    here.textContent = outside ? view.outsideText : guideEndTexts().short;
    pos.replaceChildren(here);
    if (missing.length > 0) {
      const behind = document.createElement("span");
      behind.className = "atras";
      behind.textContent = pendingCount(missing.length, outside ? state.character : null);
      pos.append(behind);
    }
    pos.className = done ? "listo con-cuenta" : "con-cuenta";
  } else {
    pos.textContent = outside ? (card ? `${view.outsideText} · ${card.map}` : view.outsideText) : `${stageName(view.act)} · paso ${view.number} de ${view.total}`;
    pos.className = "";
  }
  const minimize = byId("minimizar");
  minimize.textContent = settings.minimized ? "▢" : "–";
  minimize.title = settings.minimized ? "Desplegar" : "Minimizar";
  byId("zona").textContent = view.zone;
  const tag = byId("tag");
  const tagName = view.offRoute ? "fuera de la ruta rápida" : view.optional ? "opcional" : view.priority;
  tag.textContent = tagName;
  tag.className = `tag ${view.offRoute || view.optional ? "opcional" : view.priority}`;
  byId("ruta").hidden = settings.route !== "rapida" || view.offRoute;

  // Avisos, de más a menos urgente: problema, arranque, lo que te dejaste, nivel bajo.
  const notice = state.problem
    ? state.problem
    : replayText
      ? `${replayText} Enseguida te digo por dónde vas.`
      : state.waitingForGame
      ? "Lista. Saldrá cuando tengas PoE2 delante."
      : view.leftBehind && settings.leftNotice
        ? `Te dejaste en el ${stageName(view.leftBehind.act).toLowerCase()}: ${view.leftBehind.items.map((item) => `${item.zone} (${item.reward})`).join(", ")}.`
        : !outside && view.level === "muy-bajo" && view.areaLevel !== null && view.charLevel !== null
          ? `Vas ${view.areaLevel - view.charLevel} niveles por debajo de la zona: sube alguno antes del jefe.`
          : state.keyProblem;
  const leftBehindShown = Boolean(view.leftBehind) && settings.leftNotice && !state.problem && !replayText && !state.waitingForGame;
  byId("aviso-texto").textContent = notice ?? "";
  byId("aviso").hidden = !notice;
  byId("aviso").className = leftBehindShown ? "aviso importante" : "aviso";
  // Solo «te dejaste…» se puede quitar a mano: los demás se van solos al arreglarse.
  byId("aviso-cerrar").hidden = !leftBehindShown;
  // Lo que se acaba de hacer a petición suya. Recién quitado un aviso con la ✕, además,
  // «no avisar más»: por si lo que quiere es no verlo nunca.
  const said = state.problem || replayText ? null : state.flash;
  byId("dicho").hidden = !said;
  // Un paso que falta («primero cópialo en la web») no va en verde de «hecho», y su botón se ve como botón.
  byId("dicho").className = said?.step ? "aviso dicho paso" : "aviso dicho";
  byId("dicho-texto").textContent = said?.text ?? "";
  byId("dicho-apagar").hidden = !said?.off;
  byId("dicho-apagar").className = said?.step ? "ir" : "apagar";
  byId("dicho-apagar").dataset.accion = said?.off ?? "";
  byId("dicho-apagar").textContent = said?.offLabel ?? "no avisar más";
  // Recién cambiado de acto: cuánto baja la resistencia. Va aparte, para que no lo tape otro aviso.
  const resistNotice = state.problem || state.waitingForGame || !settings.resistNotice ? null : view.resistances;
  byId("aviso-res-texto").textContent = resistNotice ?? "";
  byId("aviso-res").hidden = !resistNotice;

  // Hay una versión nueva bajada: se dice a la vista, con un clic para ponerla ya.
  // Y mientras baja también: «Bajando la versión X… 40 %», todavía sin el botón.
  const fresh = state.updateNotice ? state.updateReady : null;
  const coming = state.updateNotice && !fresh ? state.updateDownloading : null;
  byId("nueva").hidden = !fresh && !coming;
  byId("nueva-texto").textContent = fresh ? `Versión ${fresh} lista.` : coming ? `Bajando la versión ${coming.version}… ${coming.percent} %` : "";
  byId("nueva-instalar").hidden = !fresh;

  // Ha muerto varias veces aquí: cómo pelea el jefe y qué mirar.
  const died = settings.deathHelp && !state.problem ? view.deathHelp : null;
  byId("muerte").hidden = !died;
  byId("muerte-titulo").textContent = died?.title ?? "";
  byId("muerte-lineas").replaceChildren(
    ...(died?.lines ?? []).map((line) => {
      const item = document.createElement("li");
      item.textContent = line;
      return item;
    }),
  );

  byId("pendiente").hidden = pending.length === 0;
  if (pending.length > 0) byId("pendiente-texto").textContent = pendingText(pending);
  // Lo que pide tu acto en resistencias, siempre a la vista; un clic enseña todos los actos.
  const resistNow = settings.resistLine && calm ? resistanceLine(view.resistStages) : null;
  byId("resist").hidden = !resistNow;
  byId("resist-acto").textContent = `Resistencias, ${view.campaignDone ? "mapas" : stageName(view.act).toLowerCase()}:`;
  byId("resist-texto").textContent = resistNow ?? "";
  byId("resist-flecha").textContent = state.showResistances ? "▴" : "▾";
  drawResistances(view.resistStages);
  // Cuánto llevas del acto: los pasos de antes y, si este ya está hecho, este también.
  const bar = byId("barra");
  bar.hidden = outside || Boolean(state.problem) || Boolean(replayText) || view.total <= 0;
  const stepsDone = finished ? view.total : view.number - 1 + (view.ready === true ? 1 : 0);
  const percent = Math.round((100 * Math.max(0, Math.min(view.total, stepsDone))) / Math.max(1, view.total));
  byId("barra-llena").style.width = `${percent}%`;
  byId("barra-pct").textContent = `${percent} %`;

  byId("faltan").hidden = missing.length === 0;
  byId("faltan-titulo").textContent = `${missingCount(missing.length, state.character)}. Aún puedes volver a por ${missing.length === 1 ? "ella" : "ellas"}:`;
  const missingShown = missing.slice(0, MAX_MISSED_ROWS);
  byId("faltan-lista").replaceChildren(
    ...missingShown.map((item) => {
      const row = rewardLine("dejada", item.reward, `${item.zone} · ${stageName(item.act).toLowerCase()}`);
      // Un punto, no el circulito del resumen: aquí no hay leyenda y parecería una casilla.
      row.firstElementChild!.textContent = "•";
      return row;
    }),
    ...(missing.length > missingShown.length ? [line("…", `y ${missing.length - missingShown.length} más (Ctrl+Alt+R)`, "resto")] : []),
  );

  // Los objetivos que el registro deja comprobar: la recompensa para siempre y el jefe.
  const goal = (row: string, box: string, done: boolean) => {
    byId(row).className = done ? "objetivo hecho" : "objetivo";
    byId(box).textContent = done ? "✓" : "";
    byId(box).className = done ? "casilla hecha" : "casilla";
  };
  byId("recompensa").hidden = !view.reward;
  if (view.reward) {
    goal("recompensa", "casilla", view.reward.checked);
    byId("premio").textContent = view.reward.text;
    const status = view.reward.partial
      ? `llevas ${view.reward.partial}`
      : view.reward.auto
        ? "se marca sola"
        : "el juego no avisa de esta";
    // En una zona de paso: se coge en la siguiente, y se dice («en la Mansión de Ogham · el juego no avisa de esta»).
    byId("premio-nota").textContent = view.reward.checked
      ? "cogida"
      : view.reward.where
        ? `${view.reward.where} · ${status}`
        : status;
  }
  byId("jefe").hidden = !view.boss;
  if (view.boss) {
    goal("jefe", "jefe-casilla", view.boss.dead);
    const isBoss = view.boss.label === "Jefe";
    byId("jefe-etq").textContent = `${view.boss.label}:`;
    byId("jefe-nombre").textContent = view.boss.name;
    // El que no avisa no se pide: quien quiera lo marca (Fin o la casilla), como las recompensas.
    const howMarked = view.boss.auto
      ? view.boss.spear
        ? "se marca cuando te hable el Encapuchado"
        : view.boss.opens
        ? `se marca al entrar en ${view.boss.opens}`
        : "se marca solo"
      : "el juego no avisa de su muerte";
    // En una zona de paso: el jefe está en la siguiente, y se dice («en la Mansión de Ogham · se marca solo»).
    byId("jefe-nota").textContent = view.boss.dead
      ? isBoss
        ? "muerto"
        : "hecho"
      : view.boss.where
        ? `${view.boss.where} · ${howMarked}`
        : howMarked;
  }
  byId("objeto").hidden = !view.pickup;
  if (view.pickup) {
    goal("objeto", "objeto-casilla", view.pickup.got);
    byId("objeto-nombre").textContent = view.pickup.text;
    byId("objeto-nota").textContent = view.pickup.got ? `cogido · llevas ${view.pickup.count}` : "pulsa la casilla al cogerlo";
  }
  // El jefe opcional del paso: se marca a mano (el registro no dice cuándo cae). En una zona
  // que ya es opcional entera sobra, y con la ruta rápida lo que se dice es que te lo saltes.
  const showSkip = Boolean(view.skip) && !view.optional && settings.route !== "rapida";
  byId("opcional").hidden = !showSkip;
  if (showSkip) {
    goal("opcional", "opcional-casilla", view.skipDone);
    byId("opcional-nombre").textContent = view.skip ?? "";
    byId("opcional-nota").textContent = view.skipDone ? "hecho" : "pulsa Fin o la casilla si lo haces";
  }
  // Una recompensa de la que el juego no avisa no se da por cogida ni se pide marcarla: se recuerda.
  const unknownReward = view.reward && !view.reward.checked && !view.reward.auto ? view.reward.text : null;
  // Lo mismo con un jefe del que el juego no avisa, si lo demás del paso está hecho.
  const unknownBoss = view.boss && !view.boss.dead && !view.boss.auto ? view.boss.name : null;
  setText(
    "hecho",
    view.ready !== true
      ? null
      : view.campaignDone
        ? guideEndTexts().done
        : unknownBoss
          ? `✓ ${view.reward ? "Recompensa cogida" : "Hecho"}. Si ya has matado a ${unknownBoss}, puedes seguir.`
          : unknownReward
          ? `✓ ${view.boss ? (view.boss.label === "Jefe" ? "Jefe muerto" : "Objetivo hecho") : "Hecho"}. Si ya tienes ${unknownReward}, puedes seguir.`
          : view.boss
            ? "✓ Zona hecha: puedes seguir."
            : "✓ Ya tienes lo de esta zona: puedes seguir.",
  );

  // Con la línea «Jefe:» a la vista, la frase que solo repite su nombre sobra.
  // En la vista compacta esa línea no sale: ahí el texto va entero.
  drawStepText(view.boss && !settings.compact ? withoutBossName(view.text, view.boss.name) : view.text);
  drawExtras(view, settings.route);
  // Zona hecha: la siguiente pasa de la letra pequeña del pie a una línea grande.
  const nextBig = done ? view.next : null;
  byId("sigue").hidden = !nextBig;
  // Volvió atrás a por algo y ya lo tiene: lo siguiente es regresar a donde iba.
  byId("sigue-zona").textContent = nextBig ? (nextBig.back ? `vuelve a ${nextBig.zone}` : nextBig.zone) : "";
  byId("sigue-premio").textContent = nextBig?.back ? `(${nextBig.back})` : nextBig?.reward ? `(${nextBig.reward})` : "";
  byId("luego").hidden = Boolean(nextBig);
  // El nombre de la zona siguiente va de su color, como todo sitio al que se va.
  const nextZone = document.createElement("b");
  nextZone.textContent = view.next?.zone ?? "";
  if (view.next?.back) byId("luego").replaceChildren("Luego: vuelve a ", nextZone, ` (${view.next.back})`);
  else if (view.next) byId("luego").replaceChildren("Luego: ", nextZone, view.next.reward ? ` (${view.next.reward})` : "");
  else byId("luego").textContent = view.afterCampaign ? guideEndTexts().after : guideEndTexts().end;

  const level = byId("nivel");
  const levelLabel = levelText(view, state.character);
  level.hidden = !levelLabel;
  level.textContent = levelLabel ?? "";
  level.className = `nivel ${view.level ?? ""}`;

  drawSummary(view);
  drawSettings(settings);
  // Con qué habilidad se mide una pieza (Alt+A); un clic pasa a la siguiente.
  byId("pieza-habilidad").hidden = state.gearSkill === null;
  byId("pieza-habilidad").textContent = state.gearSkill === null ? "" : `Daño de: ${state.gearSkill} ▸`;
  drawVersion(state);
  // El personaje traído de la web: cuál es y de cuándo, para saber si toca copiarlo otra vez.
  byId("ajuste-quitar-personaje").hidden = !state.linked;
  const linkedLevel = state.linked?.level ?? null;
  const behind = linkedLevel !== null && view.charLevel !== null && view.charLevel > linkedLevel;
  const linkedName = state.linked?.name ?? "";
  byId("personaje-estado").textContent = !state.linked
    ? "Trae tu personaje y te digo si vas bien contra cada jefe y qué pieza te mejora."
    : `${linkedName.charAt(0).toUpperCase()}${linkedName.slice(1)}${linkedLevel === null ? "" : `, nivel ${linkedLevel}`} · del ${shortDay(state.linked.day)}${
        state.character && state.character !== state.linked.name ? ` · lo uso con ${state.character}` : ""
      }${behind ? `. Ya eres nivel ${view.charLevel}: ponlo al día.` : ""}`;
  // El último cambio de sus números, con su día: el aviso de «Desde la última vez» dura poco.
  const since = state.linked?.since ?? null;
  byId("personaje-cambio").hidden = !since;
  byId("personaje-cambio").textContent = since ? sinceLine(since, `Último cambio (${shortDay(since.day)})`) : "";
  byId("ajuste-traer").hidden = state.linked !== null;
  byId("ajuste-cambiar").hidden = !state.linked;
  // El que vino de un código de PoB2 no tiene de dónde ponerse al día: se pega otro.
  byId("ajuste-al-dia").hidden = !state.linked?.auto;
  byId("ajuste-al-dia").classList.toggle("activo", behind);

  // Sin personaje, cómo traerlo; mientras se espera a la web, qué hay que hacer allí.
  const waiting = state.bring === "esperando";
  byId("traer").hidden = state.bring === null;
  byId("traer-texto").textContent = waiting
    ? "Elige tu personaje en la web que se ha abierto. Llega aquí solo."
    : "¿Vas bien? ¿Te mejora esa pieza? Trae tu personaje y te lo digo.";
  byId("traer-boton").hidden = waiting;
  byId("traer-cancelar").hidden = !waiting;
  byId("traer-cerrar").hidden = waiting;
}

window.ventanita.onState(draw);

// La ventanita deja pasar los clics al juego salvo en sus zonas de ratón
// (asa, engranaje, casilla y ajustes): al pasar por encima, los coge ella.
let mouseActive = false;
let draggingNow = false;
const setMouse = (over: boolean) => {
  if (mouseActive === over) return;
  mouseActive = over;
  window.ventanita.grip(over);
};
// Si la ventana no cabe en la pantalla, toda ella coge el ratón: así la rueda la baja.
const isMouseZone = (target: EventTarget | null) =>
  target instanceof Element && (document.body.classList.contains("desborda") || target.closest("[data-raton]") !== null);
document.addEventListener("mousemove", (event) => {
  if (!draggingNow) setMouse(isMouseZone(event.target));
});
document.documentElement.addEventListener("mouseleave", () => {
  if (!draggingNow) setMouse(false);
});

// El asa: al pulsar, se arrastra.
const grip = byId("asa");
grip.addEventListener("pointerdown", (event) => {
  grip.setPointerCapture(event.pointerId);
  draggingNow = true;
  window.ventanita.drag("inicio");
});
const endDrag = () => {
  if (!draggingNow) return;
  draggingNow = false;
  // Tras soltar vuelve a dejar pasar los clics; si el ratón sigue encima, el siguiente movimiento lo nota.
  mouseActive = false;
  window.ventanita.drag("fin");
};
grip.addEventListener("pointerup", endDrag);
grip.addEventListener("lostpointercapture", endDrag);

// «Empezar de cero» borra la partida: pide un segundo clic.
let resetArmed: number | null = null;
function confirmReset(button: HTMLElement): boolean {
  const disarm = () => {
    if (resetArmed !== null) window.clearTimeout(resetArmed);
    resetArmed = null;
    button.textContent = "Empezar de cero";
    button.classList.remove("confirmar");
  };
  if (resetArmed !== null) {
    disarm();
    return true;
  }
  button.textContent = "¿Seguro? Pulsa otra vez";
  button.classList.add("confirmar");
  resetArmed = window.setTimeout(disarm, 4000);
  return false;
}

// Los botones: el engranaje, la casilla de la recompensa y los ajustes.
document.addEventListener("click", (event) => {
  const target = event.target instanceof Element ? event.target : null;
  const value = target?.closest<HTMLElement>("[data-valor]");
  const group = value?.closest<HTMLElement>("[data-ajuste]");
  if (value && group) {
    window.ventanita.action(group.dataset.ajuste ?? "", value.dataset.valor);
    return;
  }
  const action = target?.closest<HTMLElement>("[data-accion]");
  if (!action) return;
  const name = action.dataset.accion ?? "";
  if (name === "cero" && !confirmReset(action)) return;
  // Las filas de una lista (un pendiente, una misión) dicen cuál con su `data-id`.
  window.ventanita.action(name, action.dataset.id);
});

// La ventana mide lo que mide la caja, también cuando el texto termina de colocarse.
// El ancho solo cuenta minimizada: ahí la caja ocupa lo que ocupa su línea.
const box = document.querySelector(".caja")!;
// ¿Cabe entera? Si no (pantalla baja, tamaño «Grande»), se puede bajar con la rueda.
const checkFit = () => document.body.classList.toggle("desborda", box.getBoundingClientRect().height > window.innerHeight + 2);
window.addEventListener("resize", checkFit);
new ResizeObserver(() => {
  const size = box.getBoundingClientRect();
  window.ventanita.reportSize(size.height + 1, size.width + 1);
  // La ventana tarda un instante en coger su alto nuevo: se mira después.
  setTimeout(checkFit, 150);
}).observe(box);
