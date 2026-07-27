let db: any = null;
let insertAuditStmt: any;
let getAuditsStmt: any;
let insertScenarioStmt: any;
let getScenariosStmt: any;
let deleteScenarioStmt: any;
let upsertSnapshotStmt: any;
let getSnapshotStmt: any;
let deleteSnapshotStmt: any;
let insertContactStmt: any;
let getContactsByRoleStmt: any;
let getAllContactsStmt: any;
let upsertContactStmt: any;

// Asynchronous DB initialization helper
export async function initDb() {
  if (db) return;
  if (typeof window !== "undefined") return;

  try {
    // Dynamic import prevents Vite client-bundler from attempting to compile node:sqlite for browser
    const { DatabaseSync } = await import("node:sqlite");
    db = new DatabaseSync("db.sqlite");

    // Initialize Tables
    db.exec(`
      CREATE TABLE IF NOT EXISTS audit_logs (
        id TEXT PRIMARY KEY,
        timestamp INTEGER NOT NULL,
        actor TEXT NOT NULL,
        action TEXT NOT NULL,
        entity TEXT NOT NULL,
        reason TEXT
      );
    `);

    db.exec(`
      CREATE TABLE IF NOT EXISTS saved_scenarios (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        disaster_type TEXT NOT NULL,
        severity TEXT NOT NULL,
        affected_zones TEXT NOT NULL,
        created_at INTEGER NOT NULL
      );
    `);

    db.exec(`
      CREATE TABLE IF NOT EXISTS active_sim_state (
        id TEXT PRIMARY KEY,
        state_json TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      );
    `);

    db.exec(`
      CREATE TABLE IF NOT EXISTS contacts (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        phone TEXT NOT NULL,
        role TEXT NOT NULL,
        zone TEXT,
        active INTEGER NOT NULL DEFAULT 1,
        created_at INTEGER NOT NULL
      );
    `);

    // Seed test contact if not already present
    const existing = db.prepare('SELECT id FROM contacts WHERE phone = ?').all('+917305974717');
    if (!existing || existing.length === 0) {
      db.prepare(`
        INSERT INTO contacts (id, name, phone, role, zone, active, created_at)
        VALUES (?, ?, ?, ?, ?, 1, ?)
      `).run('CONT-TEST-001', 'Field Commander (Test)', '+917305974717', 'allocator', null, Date.now());
    }

    // Prepare Statements
    insertAuditStmt = db.prepare(`
      INSERT INTO audit_logs (id, timestamp, actor, action, entity, reason)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    getAuditsStmt = db.prepare(`
      SELECT id, timestamp, actor, action, entity, reason
      FROM audit_logs
      ORDER BY timestamp DESC
    `);

    insertScenarioStmt = db.prepare(`
      INSERT INTO saved_scenarios (id, name, disaster_type, severity, affected_zones, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    getScenariosStmt = db.prepare(`
      SELECT id, name, disaster_type, severity, affected_zones, created_at
      FROM saved_scenarios
      ORDER BY created_at DESC
    `);

    deleteScenarioStmt = db.prepare(`
      DELETE FROM saved_scenarios WHERE id = ?
    `);

    upsertSnapshotStmt = db.prepare(`
      INSERT INTO active_sim_state (id, state_json, updated_at)
      VALUES ('current', ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        state_json = excluded.state_json,
        updated_at = excluded.updated_at
    `);

    getSnapshotStmt = db.prepare(`
      SELECT state_json FROM active_sim_state WHERE id = 'current'
    `);

    deleteSnapshotStmt = db.prepare(`
      DELETE FROM active_sim_state WHERE id = 'current'
    `);

    insertContactStmt = db.prepare(`
      INSERT OR IGNORE INTO contacts (id, name, phone, role, zone, active, created_at)
      VALUES (?, ?, ?, ?, ?, 1, ?)
    `);

    upsertContactStmt = db.prepare(`
      INSERT INTO contacts (id, name, phone, role, zone, active, created_at)
      VALUES (?, ?, ?, ?, ?, 1, ?)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name,
        phone = excluded.phone,
        role = excluded.role,
        zone = excluded.zone,
        active = excluded.active
    `);

    getContactsByRoleStmt = db.prepare(`
      SELECT id, name, phone, role, zone FROM contacts WHERE role = ? AND active = 1
    `);

    getAllContactsStmt = db.prepare(`
      SELECT id, name, phone, role, zone, active FROM contacts ORDER BY created_at DESC
    `);

  } catch (err) {
    console.error("Failed to initialize SQLite database:", err);
  }
}

export async function saveAuditToDb(log: { id: string; timestamp: number; actor: string; action: string; entity: string; reason?: string }) {
  await initDb();
  if (!insertAuditStmt) return;
  try {
    insertAuditStmt.run(log.id, log.timestamp, log.actor, log.action, log.entity, log.reason || null);
  } catch (err) {
    console.error("Error saving audit to db:", err);
  }
}

export async function getAuditsFromDb() {
  await initDb();
  if (!getAuditsStmt) return [];
  try {
    return getAuditsStmt.all() as Array<{ id: string; timestamp: number; actor: string; action: string; entity: string; reason: string | null }>;
  } catch (err) {
    console.error("Error fetching audits from db:", err);
    return [];
  }
}

export async function saveScenarioToDb(id: string, name: string, type: string, severity: string, zones: string[]) {
  await initDb();
  if (!insertScenarioStmt) return;
  try {
    insertScenarioStmt.run(id, name, type, severity, zones.join(","), Date.now());
  } catch (err) {
    console.error("Error saving scenario template:", err);
  }
}

export async function getScenariosFromDb() {
  await initDb();
  if (!getScenariosStmt) return [];
  try {
    const rows = getScenariosStmt.all() as Array<{ id: string; name: string; disaster_type: string; severity: string; affected_zones: string; created_at: number }>;
    return rows.map(r => ({
      id: r.id,
      name: r.name,
      type: r.disaster_type,
      severity: r.severity,
      zones: r.affected_zones.split(",").filter(Boolean),
      created_at: r.created_at
    }));
  } catch (err) {
    console.error("Error fetching scenario templates:", err);
    return [];
  }
}

export async function deleteScenarioFromDb(id: string) {
  await initDb();
  if (!deleteScenarioStmt) return;
  try {
    deleteScenarioStmt.run(id);
  } catch (err) {
    console.error("Error deleting scenario template:", err);
  }
}

export async function saveSimSnapshot(stateObj: any) {
  await initDb();
  if (!upsertSnapshotStmt) return;
  try {
    const stateJson = JSON.stringify(stateObj);
    upsertSnapshotStmt.run(stateJson, Date.now());
  } catch (err) {
    console.error("Error saving sim snapshot:", err);
  }
}

export async function loadSimSnapshot(): Promise<any | null> {
  await initDb();
  if (!getSnapshotStmt) return null;
  try {
    const rows = getSnapshotStmt.all() as Array<{ state_json: string }>;
    if (rows && rows.length > 0) {
      return JSON.parse(rows[0].state_json);
    }
  } catch (err) {
    console.error("Error loading sim snapshot:", err);
  }
  return null;
}

export async function clearSimSnapshot() {
  await initDb();
  if (!deleteSnapshotStmt) return;
  try {
    deleteSnapshotStmt.run();
  } catch (err) {
    console.error("Error clearing sim snapshot:", err);
  }
}

export async function getContactsByRole(role: string): Promise<{ id: string; name: string; phone: string; role: string; zone: string | null }[]> {
  await initDb();
  if (!getContactsByRoleStmt) return [];
  try {
    return getContactsByRoleStmt.all(role) as any[];
  } catch (err) {
    console.error("Error fetching contacts:", err);
    return [];
  }
}

export async function getAllContacts(): Promise<{ id: string; name: string; phone: string; role: string; zone: string | null; active: number }[]> {
  await initDb();
  if (!getAllContactsStmt) return [];
  try {
    return getAllContactsStmt.all() as any[];
  } catch (err) {
    console.error("Error fetching all contacts:", err);
    return [];
  }
}

export async function upsertContact(contact: { id: string; name: string; phone: string; role: string; zone?: string | null; active?: number }) {
  await initDb();
  if (!upsertContactStmt) return;
  try {
    upsertContactStmt.run(contact.id, contact.name, contact.phone, contact.role, contact.zone ?? null, Date.now());
  } catch (err) {
    console.error("Error upserting contact:", err);
  }
}
