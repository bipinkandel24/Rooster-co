import { useState } from "react";
import { AlertTriangle, CheckCircle2, Download, Loader2 } from "lucide-react";
import { backupReminder, buildBackup, markBackedUp } from "../data/backup";

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export default function BackupCard() {
  const [reminder, setReminder] = useState(() => backupReminder());
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const [err, setErr] = useState("");

  const download = async () => {
    setBusy(true);
    setErr("");
    setDone(null);
    try {
      const backup = await buildBackup();
      const url = URL.createObjectURL(backup.blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = backup.filename;
      a.click();
      // Safari reads the file after the click returns, so don't revoke straight away.
      setTimeout(() => URL.revokeObjectURL(url), 60_000);

      if (backup.photosError) {
        // Not a full backup, so the reminder stays up.
        setErr("The backup downloaded without the invoice photos. Please try again.");
        return;
      }
      markBackedUp();
      setReminder(null);
      setDone(backup);
    } catch {
      setErr("Couldn't make the backup. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  const c = done?.counts;

  return (
    <div style={{ marginBottom: 22 }}>
      {reminder && (
        <div className="rc-due-banner" role="status" style={{ marginBottom: 10 }}>
          <AlertTriangle size={15} color="var(--gold)" style={{ flexShrink: 0 }} />
          <span>{reminder} Download a backup now.</span>
        </div>
      )}

      <button onClick={download} disabled={busy} className="rc-export-btn" style={{ minHeight: 48 }}>
        {busy ? <Loader2 size={16} className="rc-spin" /> : <Download size={16} />}
        <span>{busy ? "Making the backup…" : "Download full backup"}</span>
      </button>

      {err && <div className="rc-urgent-note" role="alert" style={{ marginTop: 10 }}>{err}</div>}

      {c && (
        <div className="rc-sent-banner" role="status" style={{ marginTop: 10 }}>
          <CheckCircle2 size={16} color="var(--ok-text)" style={{ flexShrink: 0 }} />
          <span>
            Check that {done.filename} is in your downloads. It has{" "}
            {plural(c.invoices, "invoice")}, {plural(c.invoicePhotos, "invoice photo")},{" "}
            {plural(c.stocktakes, "stocktake")}, {plural(c.pnlWeeks, "P&L week")},{" "}
            {plural(c.temperatureChecks, "temperature check")}, {plural(c.orders, "order")} and{" "}
            {plural(c.rosters, "roster")}.
          </span>
        </div>
      )}

      <div className="rc-chat-disclaimer" style={{ marginTop: 8 }}>
        Saves the records on this device only. Keep the file somewhere private.
      </div>
    </div>
  );
}
