import { loadInvoices } from "./invoices";
import { loadSessions, loadDraft } from "./stocktake";
import { loadItems } from "./stockItems";
import { loadWeeks } from "./pnl";
import { loadLog } from "./tempLog";
import { loadHistory } from "./orderHistory";
import { loadRosters } from "./roster";
import { getScan, scanIds } from "./imageStore";

// Bump this whenever the shape of the backup file changes, so an importer can
// tell which layout it has been given.
export const BACKUP_SCHEMA_VERSION = 1;

const LAST_BACKUP = "rc_last_backup";
const REMIND_AFTER_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

// Everything the app saves starts with rc_. These two are settings, not records.
const NOT_RECORDS = ["rc_theme", LAST_BACKUP];

/** Every saved record in localStorage, parsed. Unreadable ones are kept as text. */
function readStorage() {
  const storage = {};
  const unreadable = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key.startsWith("rc_") || NOT_RECORDS.includes(key)) continue;
    const raw = localStorage.getItem(key);
    try {
      storage[key] = JSON.parse(raw);
    } catch {
      storage[key] = raw;
      unreadable.push(key);
    }
  }
  return { storage, unreadable };
}

/** The same numbers the screens show, counted with the screens' own loaders. */
export function recordCounts() {
  return {
    invoices: loadInvoices().length,
    stocktakes: loadSessions().length,
    stocktakeInProgress: loadDraft() ? 1 : 0,
    stockItems: loadItems().length,
    pnlWeeks: loadWeeks().length,
    temperatureChecks: loadLog().length,
    orders: loadHistory().length,
    rosters: loadRosters().length,
  };
}

/**
 * Build the backup file. Invoice photos live in IndexedDB rather than
 * localStorage and can be large, so they are added one at a time as separate
 * pieces of the Blob instead of one enormous string.
 */
export async function buildBackup(now = new Date()) {
  const { storage, unreadable } = readStorage();
  const counts = recordCounts();

  const pieces = [];
  let photosError = null;
  let photos = 0;
  try {
    for (const id of await scanIds()) {
      const scan = await getScan(id);
      if (!scan) continue;
      pieces.push(new Blob([`${photos ? "," : ""}\n${JSON.stringify(String(id))}:${JSON.stringify(scan)}`]));
      photos++;
    }
  } catch (e) {
    photosError = String(e?.message || e);
  }

  const head = {
    app: "rooster-co",
    schemaVersion: BACKUP_SCHEMA_VERSION,
    createdAt: now.toISOString(),
    counts: { ...counts, invoicePhotos: photos },
    unreadableKeys: unreadable,
    photosError,
    // The default item list lives in the code and is only saved once edited,
    // so record the list actually in use either way.
    stockItemsInUse: loadItems(),
    localStorage: storage,
  };

  // Splice the photos in as the last property of the same JSON object.
  const open = JSON.stringify(head, null, 2).replace(/\n}$/, "");
  const blob = new Blob([open, ',\n  "invoicePhotos": {', ...pieces, "\n  }\n}\n"], {
    type: "application/json",
  });

  return {
    blob,
    counts: head.counts,
    photosError,
    unreadable,
    filename: `rooster-backup-${now.toLocaleDateString("en-CA")}.json`,
  };
}

export function lastBackupAt() {
  try {
    const t = Date.parse(localStorage.getItem(LAST_BACKUP));
    return Number.isNaN(t) ? null : t;
  } catch {
    return null;
  }
}

export function markBackedUp(now = new Date()) {
  try {
    localStorage.setItem(LAST_BACKUP, now.toISOString());
  } catch {
    /* storage full: the reminder simply stays up */
  }
}

/** null when no reminder is needed, otherwise the text to show. */
export function backupReminder(now = Date.now()) {
  const last = lastBackupAt();
  if (last == null) return "This device's records have never been backed up.";
  const days = Math.floor((now - last) / DAY_MS);
  return now - last > REMIND_AFTER_DAYS * DAY_MS ? `Last backup was ${days} days ago.` : null;
}
