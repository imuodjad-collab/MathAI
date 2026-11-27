import { useRef, useState, type ChangeEvent } from "react";
import { FileUp, X } from "lucide-react";
import type { Editor } from "tldraw";
import { insertPdfAsContinuousSheet, PDF_IMPORT_MAX_BYTES, PDF_IMPORT_MAX_PAGES } from "../../services/mathaiPdfImport";

type Props = { editor: Editor; onClose: () => void; onComplete: () => void };

export default function PdfImportDialog({ editor, onClose, onComplete }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [width, setWidth] = useState(620);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");

  const chooseFile = (e: ChangeEvent<HTMLInputElement>) => {
    const next = e.target.files?.[0] ?? null;
    e.target.value = "";
    setError("");
    setFile(null);
    if (!next) return;
    if (next.size > PDF_IMPORT_MAX_BYTES) {
      setError("PDF must be 15 MB or smaller.");
      return;
    }
    if (next.type !== "application/pdf" && !next.name.toLowerCase().endsWith(".pdf")) {
      setError("Please select a PDF file.");
      return;
    }
    setFile(next);
  };

  const insert = async () => {
    if (!file || busy) return;
    setBusy(true);
    setError("");
    setProgress("Reading PDF...");
    try {
      const result = await insertPdfAsContinuousSheet(editor, file, {
        displayWidth: width,
        onProgress: (done, total) => setProgress(`Rendering page ${done} of ${total}...`),
      });
      setProgress(`${result.pages} pages inserted`);
      onComplete();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "PDF import failed.");
    } finally {
      setBusy(false);
    }
  };

  const buttonStyle = { border: "1px solid #d5d0ef", borderRadius: 8, padding: "9px 13px", cursor: "pointer", background: "#f2efff", color: "#4938b5" };
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 10030, background: "#171524aa", display: "grid", placeItems: "center", padding: 16 }}>
      <section role="dialog" aria-modal="true" aria-label="Import a PDF into the notebook" style={{ width: "min(560px, 100%)", background: "#fff", borderRadius: 16, padding: 22, color: "#292537", boxShadow: "0 12px 55px #0004" }}>
        <header style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "start" }}>
          <div><h2 style={{ margin: 0, fontSize: 19 }}>Import PDF</h2><p style={{ color: "#777385", fontSize: 12 }}>All PDF pages will appear vertically on one continuous MathAI sheet.</p></div>
          <button type="button" disabled={busy} aria-label="Close" onClick={onClose} style={{ border: 0, background: "transparent", cursor: "pointer" }}><X size={20} /></button>
        </header>
        <input ref={inputRef} hidden type="file" accept=".pdf,application/pdf" onChange={chooseFile} />
        <div style={{ border: "1px dashed #bdb4ed", borderRadius: 12, padding: 24, textAlign: "center", background: "#faf9ff", margin: "16px 0" }}>
          <FileUp size={29} color="#5b4cf0" />
          <p style={{ fontSize: 13, fontWeight: 600 }}>{file ? file.name : "Choose a PDF document"}</p>
          <p style={{ fontSize: 11, color: "#777385" }}>Up to {PDF_IMPORT_MAX_PAGES} pages and 15 MB in this version</p>
          <button type="button" disabled={busy} style={buttonStyle} onClick={() => inputRef.current?.click()}>{file ? "Change file" : "Choose PDF"}</button>
        </div>
        <label htmlFor="mathai-pdf-width" style={{ display: "block", fontSize: 12, fontWeight: 600 }}>PDF page width on notebook: {width} px</label>
        <input id="mathai-pdf-width" type="range" min={300} max={820} step={20} value={width} disabled={busy} onChange={e => setWidth(Number(e.target.value))} style={{ width: "100%", margin: "12px 0" }} />
        <p style={{ fontSize: 11, color: "#6d6879" }}>PDF pages are inserted as embedded images, so you can move them and annotate them. Text is not converted into editable equations yet.</p>
        {error && <p role="alert" style={{ color: "#b12639", background: "#fff0f2", padding: 9, borderRadius: 8, fontSize: 12 }}>{error}</p>}
        {busy && <p role="status" style={{ fontSize: 12, color: "#5b4cf0" }}>{progress}</p>}
        <footer style={{ display: "flex", justifyContent: "end", gap: 10, marginTop: 18 }}>
          <button type="button" disabled={busy} onClick={onClose} style={buttonStyle}>Cancel</button>
          <button type="button" disabled={busy || !file} onClick={insert} style={{ ...buttonStyle, color: "white", background: "#5b4cf0", opacity: busy || !file ? 0.5 : 1 }}>{busy ? "Importing..." : "Insert into notebook"}</button>
        </footer>
      </section>
    </div>
  );
}
