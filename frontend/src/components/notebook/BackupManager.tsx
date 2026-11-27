import { useRef, useState, type ChangeEvent } from "react";
import { Download, Upload, X, ShieldCheck, HardDriveDownload } from "lucide-react";
import type { Editor } from "tldraw";
import type { NotebookLibrary } from "../../services/notebookLibrary";
import { createBackup, downloadBackup, readBackupFile, type MathAIBackup } from "../../services/mathaiBackup";

type Props = {
  editor: Editor;
  library: NotebookLibrary;
  onRestore: (backup: MathAIBackup) => void;
  onClose: () => void;
};

export default function BackupManager({ editor, library, onRestore, onClose }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const exportNow = () => {
    try {
      setError("");
      downloadBackup(createBackup(editor, library));
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not export your backup.");
    }
  };

  const importNow = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const backup = await readBackupFile(file);
      const accepted = window.confirm(
        `Restore the MathAI backup from ${new Date(backup.exportedAt).toLocaleString()}?\n\n` +
        "This REPLACES your current pages, drawings, equations, folders and Trash.\n\n" +
        "Please export a backup of your current notebook first. Continue?"
      );
      if (accepted) onRestore(backup);
    } catch (error) {
      setError(error instanceof Error ? error.message : "Unable to read backup.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div role="presentation" style={{ position: "fixed", inset: 0, background: "rgba(22,21,40,.5)", zIndex: 9999, display: "grid", placeItems: "center", padding: 16 }}>
      <section role="dialog" aria-modal="true" aria-label="MathAI Backup Manager" style={{ width: "min(100%, 480px)", background: "#fff", color: "#262336", borderRadius: 16, padding: 24, boxShadow: "0 18px 60px #0003" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
          <h2 style={{ fontSize: 20, margin: 0 }}>Backup Manager</h2>
          <button aria-label="Close" type="button" onClick={onClose} style={{ border: 0, background: "transparent", cursor: "pointer" }}><X size={20}/></button>
        </div>
        <p style={{ color: "#686576", fontSize: 13, lineHeight: 1.6 }}>
          Your notebook uses local browser storage. Download backups regularly to protect your work.
        </p>
        <div style={{ display: "grid", gap: 12, marginTop: 20 }}>
          <button type="button" onClick={exportNow} disabled={busy} style={{ display: "flex", alignItems: "center", gap: 12, padding: 15, background: "#f1eeff", border: "1px solid #ded7fb", borderRadius: 10, color: "#4434bd", cursor: "pointer", textAlign: "left" }}>
            <Download size={20}/> <span><strong>Export backup</strong><small style={{ display: "block", marginTop: 4 }}>Download pages, shapes and folder organization as JSON</small></span>
          </button>
          <button type="button" onClick={() => inputRef.current?.click()} disabled={busy} style={{ display: "flex", alignItems: "center", gap: 12, padding: 15, background: "#f8f8fa", border: "1px solid #e5e3ed", borderRadius: 10, color: "#353044", cursor: "pointer", textAlign: "left" }}>
            <Upload size={20}/> <span><strong>{busy ? "Checking backup..." : "Restore backup"}</strong><small style={{ display: "block", marginTop: 4 }}>Validate a MathAI JSON file before replacing your notes</small></span>
          </button>
        </div>
        <input ref={inputRef} hidden type="file" accept=".json,application/json" onChange={importNow} />
        {error && <p role="alert" style={{ color: "#b42332", fontSize: 13 }}>{error}</p>}
        <p style={{ display: "flex", gap: 8, color: "#656274", fontSize: 12, marginTop: 20, lineHeight: 1.5 }}>
          <ShieldCheck size={16} style={{ flexShrink: 0 }}/> Restore requires confirmation. This first version backs up the tldraw document and library; separately stored image assets may not be portable yet.
        </p>
        <p style={{ display: "flex", gap: 8, alignItems: "center", color: "#7b7886", fontSize: 11, marginBottom: 0 }}>
          <HardDriveDownload size={14}/> All backup operations run in your browser. No server upload.
        </p>
      </section>
    </div>
  );
}
