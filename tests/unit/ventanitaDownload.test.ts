import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import express from "express";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApiApp } from "../../server/app.js";
import { createVentanitaStatus, ventanitaRoutes } from "../../server/ventanita.js";
import {
  VENTANITA_FILES,
  VENTANITA_INSTALLERS,
  VENTANITA_RELEASE_BASE,
  overlayDownloadPath,
  ventanitaInstallerOf,
  ventanitaTarget,
  ventanitaVersionOf,
} from "../../shared/ventanita.js";
import { DIRECT_TOOL_TEST_ID, DIRECT_TOOL_VIEW, directToolFromSearch } from "../../src/guides/routes.js";

/** El `latest.yml` que escribe electron-builder, tal cual salió el 29-11-2026. */
const LATEST_YML = [
  "version: 0.1.1",
  "files:",
  "  - url: ExileCopilotVentanita-Setup.exe",
  "    sha512: Auaf6l0vAsfomVRxxMuSMyxXrxvInMFk6P6dEvPHhAfnQnp7FS6YTw5wigBBXgpMMShQvYijpsPv0f6l2Q8KgA==",
  "    size: 122155346",
  "path: ExileCopilotVentanita-Setup.exe",
  "releaseDate: '2026-11-29T15:24:20.794Z'",
  "",
].join("\n");

describe("descarga de la ventanita: a dónde lleva cada archivo", () => {
  it("solo los tres archivos conocidos tienen destino", () => {
    for (const file of VENTANITA_FILES) expect(ventanitaTarget(file)).toBe(`${VENTANITA_RELEASE_BASE}/${file}`);
    expect(ventanitaTarget("otra-cosa.exe")).toBeNull();
    expect(ventanitaTarget("../latest.yml")).toBeNull();
    expect(ventanitaTarget("")).toBeNull();
  });

  it("el botón de la web baja el instalador que nombra latest.yml, y es uno de los conocidos", () => {
    expect(ventanitaInstallerOf(LATEST_YML)).toBe("ExileCopilotVentanita-Setup.exe");
    const renamed = LATEST_YML.replace(/ExileCopilotVentanita/g, "ExileCopilotOverlay");
    expect(ventanitaInstallerOf(renamed)).toBe("ExileCopilotOverlay-Setup.exe");
    expect(ventanitaInstallerOf(renamed.replace(/\n/g, "\r\n"))).toBe("ExileCopilotOverlay-Setup.exe");
    // Un nombre que la web no deja pasar no se ofrece: se baja el de siempre.
    expect(ventanitaInstallerOf("version: 9.9.9\npath: otra-cosa.exe\n")).toBeNull();
    expect(ventanitaInstallerOf("<html>Not Found</html>")).toBeNull();
    expect(overlayDownloadPath(null)).toBe("/overlay/ExileCopilotVentanita-Setup.exe");
    expect(overlayDownloadPath("ExileCopilotOverlay-Setup.exe")).toBe("/overlay/ExileCopilotOverlay-Setup.exe");
    for (const file of VENTANITA_INSTALLERS) expect(ventanitaTarget(file)).not.toBeNull();
  });

  it("lee la versión de latest.yml y no se inventa una", () => {
    expect(ventanitaVersionOf(LATEST_YML)).toBe("0.1.1");
    expect(ventanitaVersionOf(LATEST_YML.replace(/\n/g, "\r\n"))).toBe("0.1.1");
    expect(ventanitaVersionOf("version: '1.2.3-beta.1'\n")).toBe("1.2.3-beta.1");
    expect(ventanitaVersionOf("<html>Not Found</html>")).toBeNull();
    expect(ventanitaVersionOf("files:\n  - version: 9.9.9\n")).toBeNull();
    expect(ventanitaVersionOf("")).toBeNull();
  });
});

describe("¿hay ventanita publicada?", () => {
  it("con latest.yml publicado dice la versión y lo recuerda diez minutos", async () => {
    let calls = 0;
    let clock = 0;
    const status = createVentanitaStatus({
      now: () => clock,
      fetchImpl: async (url) => {
        calls += 1;
        expect(url).toBe(`${VENTANITA_RELEASE_BASE}/latest.yml`);
        return { ok: true, text: async () => LATEST_YML };
      },
    });
    expect(await status()).toEqual({ available: true, version: "0.1.1", file: "ExileCopilotVentanita-Setup.exe" });
    clock = 9 * 60 * 1000;
    expect(await status()).toEqual({ available: true, version: "0.1.1", file: "ExileCopilotVentanita-Setup.exe" });
    expect(calls).toBe(1);
    clock = 11 * 60 * 1000;
    await status();
    expect(calls).toBe(2);
  });

  it("sin nada publicado (404) no hay botón, y vuelve a mirar a los dos minutos", async () => {
    let calls = 0;
    let clock = 0;
    const status = createVentanitaStatus({
      now: () => clock,
      fetchImpl: async () => {
        calls += 1;
        return { ok: false, text: async () => "Not Found" };
      },
    });
    expect(await status()).toEqual({ available: false, version: null, file: null });
    clock = 60 * 1000;
    await status();
    expect(calls).toBe(1);
    clock = 3 * 60 * 1000;
    await status();
    expect(calls).toBe(2);
  });

  it("sin red tampoco hay botón, y no revienta", async () => {
    const status = createVentanitaStatus({
      fetchImpl: async () => {
        throw new Error("sin red");
      },
    });
    expect(await status()).toEqual({ available: false, version: null, file: null });
  });

  it("dos visitas a la vez hacen una sola consulta", async () => {
    let calls = 0;
    const status = createVentanitaStatus({
      fetchImpl: async () => {
        calls += 1;
        return { ok: true, text: async () => LATEST_YML };
      },
    });
    await Promise.all([status(), status(), status()]);
    expect(calls).toBe(1);
  });
});

describe("direcciones de la ventanita en el servidor", () => {
  let server: Server;
  let base: string;

  beforeAll(async () => {
    const app = express();
    app.use(
      "/api",
      createApiApp({
        dbPath: ":memory:",
        config: { poeNinjaOffline: true },
        ventanitaStatus: async () => ({ available: true, version: "0.1.1", file: "ExileCopilotVentanita-Setup.exe" }),
      }),
    );
    app.use(ventanitaRoutes());
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => resolve());
    });
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
  });

  it("/ventanita/<archivo> redirige a la release, sin cookie", async () => {
    for (const file of VENTANITA_FILES) {
      const response = await fetch(`${base}/ventanita/${file}`, { redirect: "manual" });
      expect(response.status).toBe(302);
      expect(response.headers.get("location")).toBe(`${VENTANITA_RELEASE_BASE}/${file}`);
      expect(response.headers.get("set-cookie")).toBeNull();
    }
  });

  it("cualquier otro archivo es un 404 de verdad", async () => {
    const response = await fetch(`${base}/ventanita/otra-cosa.exe`, { redirect: "manual" });
    expect(response.status).toBe(404);
    expect(response.headers.get("location")).toBeNull();
  });

  it("/overlay y /overlay/<archivo> hacen lo mismo con el nombre nuevo", async () => {
    const card = await fetch(`${base}/overlay`, { redirect: "manual" });
    expect(card.status).toBe(302);
    expect(card.headers.get("location")).toBe("/?open=overlay");
    for (const file of VENTANITA_FILES) {
      const response = await fetch(`${base}/overlay/${file}`, { redirect: "manual" });
      expect(response.status).toBe(302);
      expect(response.headers.get("location")).toBe(`${VENTANITA_RELEASE_BASE}/${file}`);
    }
    expect((await fetch(`${base}/overlay/otra-cosa.exe`, { redirect: "manual" })).status).toBe(404);
  });

  it("/ventanita, a secas, lleva a su tarjeta", async () => {
    const response = await fetch(`${base}/ventanita`, { redirect: "manual" });
    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe("/?open=ventanita");
  });

  it("/api/ventanita dice si hay versión publicada", async () => {
    const response = await fetch(`${base}/api/ventanita`);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ available: true, version: "0.1.1", file: "ExileCopilotVentanita-Setup.exe" });
  });
});

describe("enlace directo a la ventanita", () => {
  it("?open=ventanita abre la guía del acto en su tarjeta", () => {
    expect(directToolFromSearch("?open=ventanita")).toBe("overlay");
    expect(directToolFromSearch("?abrir=ventanita&ref=steam")).toBe("overlay");
    expect(directToolFromSearch("?open=overlay")).toBe("overlay");
    expect(DIRECT_TOOL_TEST_ID.overlay).toBe("ventanita");
    expect(DIRECT_TOOL_VIEW.overlay).toBe("guia");
    expect(DIRECT_TOOL_VIEW.gems).toBe("herramientas");
  });
});
