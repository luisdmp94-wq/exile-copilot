import { setPriority } from "node:os";
import { join } from "node:path";
import { utilityProcess, type UtilityProcess } from "electron";
import type { GearRequest, GearResponse } from "./gearProtocol";

/** Sin medir nada en este rato se cierra: su memoria hace más falta al juego. */
const IDLE_MS = 10 * 60_000;
/** Si no contesta en esto, se da por colgado y se arranca otro la próxima vez. */
const ANSWER_MS = 40_000;

/** El proceso de Path of Building: se arranca con la primera pieza y se cierra solo si no se usa. */
export class GearEngine {
  private child: UtilityProcess | null = null;
  private waiting = new Map<number, (answer: GearResponse) => void>();
  private nextId = 1;
  private idle: NodeJS.Timeout | null = null;

  get running(): boolean {
    return this.child !== null;
  }

  /** Para las pruebas: cuál es su proceso. */
  get pid(): number | undefined {
    return this.child?.pid;
  }

  private start(): UtilityProcess {
    const child = utilityProcess.fork(join(__dirname, "gearWorker.cjs"), [], { serviceName: "Exile Copilot · Path of Building", stdio: "ignore" });
    child.once("spawn", () => {
      // Por debajo del juego: medir una pieza no le quita procesador.
      try {
        if (child.pid) setPriority(child.pid, 10);
      } catch {
        // Sin permiso para cambiarla, va con la normal.
      }
    });
    child.on("message", (answer: GearResponse) => {
      this.waiting.get(answer.id)?.(answer);
      // Tras un fallo el motor puede quedar a medias: la próxima pieza, con uno limpio.
      if (!answer.ok) this.stop();
    });
    child.once("exit", () => {
      if (this.child === child) this.stop();
    });
    this.child = child;
    return child;
  }

  measure(request: Omit<GearRequest, "id">): Promise<GearResponse> {
    const id = this.nextId++;
    if (this.idle) clearTimeout(this.idle);
    this.idle = setTimeout(() => this.stop(), IDLE_MS);
    const child = this.child ?? this.start();
    return new Promise((resolve) => {
      const timer = setTimeout(() => this.stop(), ANSWER_MS);
      this.waiting.set(id, (answer) => {
        clearTimeout(timer);
        this.waiting.delete(id);
        resolve(answer);
      });
      child.postMessage({ id, ...request } satisfies GearRequest);
    });
  }

  stop(): void {
    const child = this.child;
    this.child = null;
    if (this.idle) clearTimeout(this.idle);
    this.idle = null;
    child?.kill();
    for (const [id, done] of [...this.waiting]) done({ id, ok: false, message: "cerrado" });
  }
}
