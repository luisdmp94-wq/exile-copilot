import { createHash, randomBytes } from "node:crypto";
import { withTransaction, type Database } from "./database.js";

/**
 * Repositorios pequeños sobre `price_cache` y `characters`.
 * Sin ORM: SQL estándar y funciones mínimas.
 */

export interface PriceCacheRow {
  key: string;
  league: string;
  category: string;
  payload: string;
  etag: string | null;
  fetched_at: string;
}

export function getCacheEntry(db: Database, key: string): PriceCacheRow | null {
  const row = db
    .prepare(
      "SELECT key, league, category, payload, etag, fetched_at FROM price_cache WHERE key = ?",
    )
    .get(key);
  return (row as PriceCacheRow | undefined) ?? null;
}

export function setCacheEntry(
  db: Database,
  entry: {
    key: string;
    league: string;
    category: string;
    payload: string;
    etag: string | null;
    fetchedAt: string;
  },
): void {
  db.prepare(
    `INSERT INTO price_cache (key, league, category, payload, etag, fetched_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET
       league = excluded.league,
       category = excluded.category,
       payload = excluded.payload,
       etag = excluded.etag,
       fetched_at = excluded.fetched_at`,
  ).run(
    entry.key,
    entry.league,
    entry.category,
    entry.payload,
    entry.etag,
    entry.fetchedAt,
  );
}

/** Refresca solo fetched_at (usado tras un 304 Not Modified). */
export function touchCacheEntry(db: Database, key: string, fetchedAt: string): void {
  db.prepare("UPDATE price_cache SET fetched_at = ? WHERE key = ?").run(
    fetchedAt,
    key,
  );
}

/** Borra una entrada de caché (p. ej. cuando el payload almacenado está corrupto). */
export function deleteCacheEntry(db: Database, key: string): void {
  db.prepare("DELETE FROM price_cache WHERE key = ?").run(key);
}

export interface CharacterRow {
  id: string;
  owner_id: string | null;
  payload: string;
  updated_at: string;
}

export function saveCharacter(
  db: Database,
  id: string,
  payload: string,
  ownerId: string | null = null,
): boolean {
  const result = ownerId === null
    ? db.prepare(
        `INSERT INTO characters (id, owner_id, payload, updated_at)
         VALUES (?, NULL, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           payload = excluded.payload,
           updated_at = excluded.updated_at`,
      ).run(id, payload, new Date().toISOString())
    : db.prepare(
        `INSERT INTO characters (id, owner_id, payload, updated_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           payload = excluded.payload,
           updated_at = excluded.updated_at
         WHERE characters.owner_id = excluded.owner_id`,
      ).run(id, ownerId, payload, new Date().toISOString());
  return Number(result.changes) > 0;
}

export function getCharacter(db: Database, id: string): CharacterRow | null {
  const row = db
    .prepare("SELECT id, owner_id, payload, updated_at FROM characters WHERE id = ?")
    .get(id);
  return (row as CharacterRow | undefined) ?? null;
}

/** Último expediente de una sesión anónima; nunca mezcla propietarios. */
export function getMostRecentCharacterForOwner(
  db: Database,
  ownerId: string,
): CharacterRow | null {
  const row = db
    .prepare(
      `SELECT id, owner_id, payload, updated_at
         FROM characters
        WHERE owner_id = ?
        ORDER BY updated_at DESC, id DESC
        LIMIT 1`,
    )
    .get(ownerId);
  return (row as CharacterRow | undefined) ?? null;
}

export function listCharactersForOwner(
  db: Database,
  ownerId: string,
  options: { offset: number; limit: number },
): CharacterRow[] {
  return db
    .prepare(
      `SELECT id, owner_id, payload, updated_at
         FROM characters
        WHERE owner_id = ?
        ORDER BY updated_at DESC, id DESC
        LIMIT ? OFFSET ?`,
    )
    .all(ownerId, options.limit, options.offset) as unknown as CharacterRow[];
}

export function countCharactersForOwner(db: Database, ownerId: string): number {
  const row = db
    .prepare("SELECT COUNT(*) AS count FROM characters WHERE owner_id = ?")
    .get(ownerId) as { count: number | bigint };
  return Number(row.count);
}

export function claimCharacterOwner(db: Database, id: string, ownerId: string): boolean {
  const result = db
    .prepare("UPDATE characters SET owner_id = ? WHERE id = ? AND owner_id IS NULL")
    .run(ownerId, id);
  return Number(result.changes) > 0;
}

export interface DeletedVisitorData {
  characters: number;
  journalEntries: number;
  journalStates: number;
  mentorThreads: number;
  buildMemoryEntries: number;
  decisionSessions: number;
  decisionSessionEvents: number;
}

/**
 * Borra en una sola transacción todos los datos privados de un visitante.
 * La caché económica es global y no contiene datos del jugador, por lo que no
 * forma parte de esta operación.
 */
export function deleteVisitorData(
  db: Database,
  ownerId: string,
): DeletedVisitorData {
  return withTransaction(db, () => {
    const ownedCharacter =
      "character_id IN (SELECT id FROM characters WHERE owner_id = ?)";
    const mentorThreads = Number(
      db.prepare("DELETE FROM mentor_threads WHERE owner_id = ?").run(ownerId).changes,
    );
    const decisionSessionEvents = Number(
      db
        .prepare(`DELETE FROM decision_session_events WHERE ${ownedCharacter}`)
        .run(ownerId).changes,
    );
    const decisionSessions = Number(
      db
        .prepare(`DELETE FROM decision_sessions WHERE ${ownedCharacter}`)
        .run(ownerId).changes,
    );
    const buildMemoryEntries = Number(
      db
        .prepare(`DELETE FROM build_memory_entries WHERE ${ownedCharacter}`)
        .run(ownerId).changes,
    );
    const journalStates = Number(
      db.prepare(`DELETE FROM journal_state WHERE ${ownedCharacter}`).run(ownerId)
        .changes,
    );
    const journalEntries = Number(
      db
        .prepare(`DELETE FROM journal_entries WHERE ${ownedCharacter}`)
        .run(ownerId).changes,
    );
    const characters = Number(
      db.prepare("DELETE FROM characters WHERE owner_id = ?").run(ownerId).changes,
    );
    // Las claves del overlay de ese visitante dejan de valer.
    db.prepare("DELETE FROM overlay_sync WHERE owner_id = ?").run(ownerId);
    return {
      characters,
      journalEntries,
      journalStates,
      mentorThreads,
      buildMemoryEntries,
      decisionSessions,
      decisionSessionEvents,
    };
  });
}

export interface OverlaySyncRow {
  token: string;
  owner_id: string;
  name: string;
  class_name: string;
}

/**
 * La clave del overlay para un personaje de un visitante: la misma cada vez que
 * se pide para el mismo nombre y clase, así el overlay que ya la tiene sigue valiendo.
 */
export function overlaySyncToken(db: Database, ownerId: string, name: string, className: string): string {
  const existing = db
    .prepare("SELECT token FROM overlay_sync WHERE owner_id = ? AND name = ? AND class_name = ?")
    .get(ownerId, name, className) as { token: string } | undefined;
  if (existing) return existing.token;
  const token = randomBytes(16).toString("hex");
  db.prepare("INSERT INTO overlay_sync (token, owner_id, name, class_name, created_at) VALUES (?, ?, ?, ?, ?)").run(
    token,
    ownerId,
    name,
    className,
    new Date().toISOString(),
  );
  return token;
}

export function getOverlaySync(db: Database, token: string): OverlaySyncRow | null {
  const row = db.prepare("SELECT token, owner_id, name, class_name FROM overlay_sync WHERE token = ?").get(token);
  return (row as OverlaySyncRow | undefined) ?? null;
}

export interface MentorThreadRow {
  character_id: string;
  owner_id: string;
  inputs_hash: string;
  payload: string;
  updated_at: string;
}

function hashMentorInputsKey(threadInputsKey: string): string {
  return createHash("sha256").update(threadInputsKey, "utf8").digest("hex");
}

/** Guarda solo la huella de los inputs autoritativos, nunca la ficha duplicada. */
export function saveMentorThread(
  db: Database,
  input: {
    characterId: string;
    ownerId: string;
    threadInputsKey: string;
    payload: string;
    updatedAt: string;
  },
): boolean {
  const result = db.prepare(
    `INSERT INTO mentor_threads (
       character_id, owner_id, inputs_hash, payload, updated_at
     ) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(character_id) DO UPDATE SET
       inputs_hash = excluded.inputs_hash,
       payload = excluded.payload,
       updated_at = excluded.updated_at
     WHERE mentor_threads.owner_id = excluded.owner_id`,
  ).run(
    input.characterId,
    input.ownerId,
    hashMentorInputsKey(input.threadInputsKey),
    input.payload,
    input.updatedAt,
  );
  return Number(result.changes) > 0;
}

/**
 * Devuelve el hilo únicamente para el propietario y la misma huella. Si los
 * inputs cambiaron, retira la conversación obsoleta en el mismo acceso.
 */
export function getMatchingMentorThread(
  db: Database,
  characterId: string,
  ownerId: string,
  threadInputsKey: string,
): MentorThreadRow | null {
  const row = db.prepare(
    `SELECT character_id, owner_id, inputs_hash, payload, updated_at
       FROM mentor_threads
      WHERE character_id = ? AND owner_id = ?`,
  ).get(characterId, ownerId) as MentorThreadRow | undefined;
  if (row === undefined) return null;
  if (row.inputs_hash === hashMentorInputsKey(threadInputsKey)) return row;
  db.prepare(
    "DELETE FROM mentor_threads WHERE character_id = ? AND owner_id = ?",
  ).run(characterId, ownerId);
  return null;
}

export function deleteMentorThread(
  db: Database,
  characterId: string,
  ownerId: string,
): boolean {
  const result = db.prepare(
    "DELETE FROM mentor_threads WHERE character_id = ? AND owner_id = ?",
  ).run(characterId, ownerId);
  return Number(result.changes) > 0;
}

export interface BuildMemoryEntryRow {
  id: string;
  character_id: string;
  kind: string;
  payload: string;
  active: number;
  created_at: string;
  updated_at: string;
}

export function saveBuildMemoryEntry(
  db: Database,
  entry: {
    id: string;
    characterId: string;
    kind: string;
    payload: string;
    active: boolean;
    createdAt: string;
    updatedAt: string;
  },
): void {
  db.prepare(
    `INSERT INTO build_memory_entries (
       id, character_id, kind, payload, active, created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       kind = excluded.kind,
       payload = excluded.payload,
       active = excluded.active,
       updated_at = excluded.updated_at`,
  ).run(
    entry.id,
    entry.characterId,
    entry.kind,
    entry.payload,
    entry.active ? 1 : 0,
    entry.createdAt,
    entry.updatedAt,
  );
}

export function getBuildMemoryEntry(
  db: Database,
  id: string,
): BuildMemoryEntryRow | null {
  const row = db
    .prepare(
      `SELECT id, character_id, kind, payload, active, created_at, updated_at
       FROM build_memory_entries WHERE id = ?`,
    )
    .get(id);
  return (row as BuildMemoryEntryRow | undefined) ?? null;
}

export function listBuildMemoryEntries(
  db: Database,
  characterId: string,
): BuildMemoryEntryRow[] {
  return db
    .prepare(
      `SELECT id, character_id, kind, payload, active, created_at, updated_at
       FROM build_memory_entries
       WHERE character_id = ? AND active = 1
       ORDER BY updated_at DESC, created_at DESC, id DESC
       LIMIT 100`,
    )
    .all(characterId) as unknown as BuildMemoryEntryRow[];
}

export interface JournalEntryRow {
  id: string;
  character_id: string;
  payload: string;
  created_at: string;
  updated_at: string;
}

export function saveJournalEntry(
  db: Database,
  entry: {
    id: string;
    characterId: string;
    payload: string;
    status: string;
    recommendationId: string | null;
    recommendationActionKind: string | null;
    createdAt: string;
    updatedAt: string;
  },
): void {
  db.prepare(
    `INSERT INTO journal_entries (
       id, character_id, payload, status, recommendation_id,
       recommendation_action_kind, created_at, updated_at
     )
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       character_id = excluded.character_id,
       payload = excluded.payload,
       status = excluded.status,
       recommendation_id = excluded.recommendation_id,
       recommendation_action_kind = excluded.recommendation_action_kind,
       updated_at = excluded.updated_at`,
  ).run(
    entry.id,
    entry.characterId,
    entry.payload,
    entry.status,
    entry.recommendationId,
    entry.recommendationActionKind,
    entry.createdAt,
    entry.updatedAt,
  );
}

export function getJournalEntry(db: Database, id: string): JournalEntryRow | null {
  const row = db
    .prepare(
      `SELECT id, character_id, payload, created_at, updated_at
       FROM journal_entries WHERE id = ?`,
    )
    .get(id);
  return (row as JournalEntryRow | undefined) ?? null;
}

export function listJournalEntries(db: Database, characterId: string): JournalEntryRow[] {
  const rows = db
    .prepare(
      `SELECT id, character_id, payload, created_at, updated_at
       FROM journal_entries
       WHERE character_id = ?
       ORDER BY updated_at DESC, created_at DESC, id DESC`,
    )
    .all(characterId);
  return rows as unknown as JournalEntryRow[];
}

/** Lectura acotada usada por el motor: solo resultados de recomendaciones. */
export function listCompletedRecommendationJournalEntries(
  db: Database,
  characterId: string,
  limit: number,
): JournalEntryRow[] {
  const safeLimit = Math.max(1, Math.min(Math.trunc(limit), 100));
  const rows = db
    .prepare(
      `SELECT id, character_id, payload, created_at, updated_at
       FROM journal_entries
       WHERE character_id = ?
         AND status = 'completed'
         AND recommendation_id IS NOT NULL
         AND recommendation_action_kind = 'game_change'
       ORDER BY updated_at DESC, created_at DESC, id DESC
       LIMIT ?`,
    )
    .all(characterId, safeLimit);
  return rows as unknown as JournalEntryRow[];
}

export function getJournalPrimaryEntryId(db: Database, characterId: string): string | null {
  const row = db
    .prepare("SELECT primary_entry_id FROM journal_state WHERE character_id = ?")
    .get(characterId) as { primary_entry_id: string | null } | undefined;
  return row?.primary_entry_id ?? null;
}

export function setJournalPrimaryEntryId(
  db: Database,
  characterId: string,
  entryId: string | null,
): void {
  db.prepare(
    `INSERT INTO journal_state (character_id, primary_entry_id, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(character_id) DO UPDATE SET
       primary_entry_id = excluded.primary_entry_id,
       updated_at = excluded.updated_at`,
  ).run(characterId, entryId, new Date().toISOString());
}

export function getActiveSessionId(db: Database, characterId: string): string | null {
  const row = db
    .prepare("SELECT active_session_id FROM journal_state WHERE character_id = ?")
    .get(characterId) as { active_session_id: string | null } | undefined;
  return row?.active_session_id ?? null;
}

export function setActiveSessionId(
  db: Database,
  characterId: string,
  sessionId: string | null,
): void {
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO journal_state (character_id, primary_entry_id, active_session_id, updated_at)
     VALUES (?, NULL, ?, ?)
     ON CONFLICT(character_id) DO UPDATE SET
       active_session_id = excluded.active_session_id,
       updated_at = excluded.updated_at`,
  ).run(characterId, sessionId, now);
}

export interface DecisionSessionRow {
  id: string;
  character_id: string;
  payload: string;
  status: string;
  character_fingerprint: string;
  created_at: string;
  updated_at: string;
}

export function saveDecisionSession(
  db: Database,
  session: {
    id: string;
    characterId: string;
    payload: string;
    status: string;
    characterFingerprint: string;
    createdAt: string;
    updatedAt: string;
  },
): void {
  db.prepare(
    `INSERT INTO decision_sessions (
       id, character_id, payload, status, character_fingerprint, created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       payload = excluded.payload,
       status = excluded.status,
       character_fingerprint = excluded.character_fingerprint,
       updated_at = excluded.updated_at`,
  ).run(
    session.id,
    session.characterId,
    session.payload,
    session.status,
    session.characterFingerprint,
    session.createdAt,
    session.updatedAt,
  );
}

export function getDecisionSession(db: Database, id: string): DecisionSessionRow | null {
  const row = db
    .prepare(
      `SELECT id, character_id, payload, status, character_fingerprint, created_at, updated_at
       FROM decision_sessions WHERE id = ?`,
    )
    .get(id);
  return (row as DecisionSessionRow | undefined) ?? null;
}

export function listDecisionSessions(
  db: Database,
  characterId: string,
  limit: number,
): DecisionSessionRow[] {
  const safeLimit = Math.max(1, Math.min(Math.trunc(limit), 20));
  const rows = db
    .prepare(
      `SELECT id, character_id, payload, status, character_fingerprint, created_at, updated_at
       FROM decision_sessions
       WHERE character_id = ?
       ORDER BY updated_at DESC, created_at DESC, id DESC
       LIMIT ?`,
    )
    .all(characterId, safeLimit);
  return rows as unknown as DecisionSessionRow[];
}

export function getEventByIdempotencyKey(
  db: Database,
  idempotencyKey: string,
): {
  payload: string;
  character_id: string;
  operation: string | null;
  request_fingerprint: string | null;
} | null {
  const row = db
    .prepare(
      `SELECT payload, character_id, operation, request_fingerprint
       FROM decision_session_events WHERE idempotency_key = ?`,
    )
    .get(idempotencyKey);
  return (
    (row as
      | {
          payload: string;
          character_id: string;
          operation: string | null;
          request_fingerprint: string | null;
        }
      | undefined) ?? null
  );
}

/** Sesiones más antiguas que sobran al aplicar la retención máxima. */
export function listDecisionSessionIdsBeyond(
  db: Database,
  characterId: string,
  keep: number,
): string[] {
  const safeKeep = Math.max(0, Math.trunc(keep));
  const rows = db
    .prepare(
      `SELECT id FROM decision_sessions
       WHERE character_id = ?
       ORDER BY updated_at DESC, created_at DESC, id DESC
       LIMIT -1 OFFSET ?`,
    )
    .all(characterId, safeKeep);
  return (rows as unknown as Array<{ id: string }>).map((row) => row.id);
}

/** Borra una sesión y su historial. Solo lo usa la retención documentada. */
export function deleteDecisionSession(db: Database, sessionId: string): void {
  db.prepare(`DELETE FROM decision_session_events WHERE session_id = ?`).run(sessionId);
  db.prepare(`DELETE FROM decision_sessions WHERE id = ?`).run(sessionId);
}

export function countSessionEvents(db: Database, sessionId: string): number {
  const row = db
    .prepare(`SELECT COUNT(*) AS n FROM decision_session_events WHERE session_id = ?`)
    .get(sessionId) as { n: number | bigint } | undefined;
  return Number(row?.n ?? 0);
}

export function saveDecisionSessionEvent(
  db: Database,
  event: {
    id: string;
    sessionId: string;
    characterId: string;
    idempotencyKey: string;
    payload: string;
    createdAt: string;
    operation: string;
    requestFingerprint: string;
  },
): void {
  db.prepare(
    `INSERT INTO decision_session_events (
       id, session_id, character_id, idempotency_key, payload, created_at,
       operation, request_fingerprint
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    event.id,
    event.sessionId,
    event.characterId,
    event.idempotencyKey,
    event.payload,
    event.createdAt,
    event.operation,
    event.requestFingerprint,
  );
}

export function listDecisionSessionEvents(
  db: Database,
  sessionId: string,
  limit: number,
): Array<{ payload: string }> {
  // 42 = tope de material (40) más la reserva de cierre (2).
  const safeLimit = Math.max(1, Math.min(Math.trunc(limit), 42));
  const rows = db
    .prepare(
      `SELECT payload FROM decision_session_events
       WHERE session_id = ?
       ORDER BY created_at ASC, id ASC
       LIMIT ?`,
    )
    .all(sessionId, safeLimit);
  return rows as unknown as Array<{ payload: string }>;
}
