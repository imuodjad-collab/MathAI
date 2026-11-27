import { useState } from "react";
import type { Editor } from "tldraw";
import { FileText, Image, X, Download } from "lucide-react";
import type { NotebookLibrary } from "../../services/notebookLibrary";
import {
  exportMathAINotes,
  type MathAIExportOptions,
} from "../../services/mathaiExport";

type Props = {
  editor: Editor;
  library: NotebookLibrary;
  onClose: () => void;
};

const panel: React.CSSProperties = { background: "white", color: "#292537", borderRadius: 16, padding: 24, width: "min(480px, 100%)", boxShadow: "0 16px 65px #0003" };
const option: React.CSSProperties = { display: "flex", alignItems: "center", gap: 9, padding: "11px 13px", borderRadius: 10, border: "1px solid #e0dbea", cursor: "pointer" };

export default function ExportManager({ editor, library, onClose }: Props) {
  const [options, setOptions] = useState<MathAIExportOptions>({
    format: "pdf", scope: "current", quality: "high", linedPaper: true, pdfLayout: "compact",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const change = <K extends keyof MathAIExportOptions>(key: K, value: MathAIExportOptions[K]) =>
    setOptions((old) => ({ ...old, [key]: value }));

  const exportNow = async () => {
    setBusy(true); setError(""); setMessage("");
    try {
      const count = await exportMathAINotes(editor, library, options);
      setMessage(`Prepared ${count} notebook page${count === 1 ? "" : "s"}. Check your downloads.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "The export could not be completed.");
    } finally { setBusy(false); }
  };

  return (
    <div style={{ position: "fixed", inset: 0, background: "#17152488", zIndex: 10000, display: "grid", placeItems: "center", padding: 15 }}>
      <section role="dialog" aria-modal="true" aria-label="Export notebook" style={panel}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
          <h2 style={{ fontSize: 19, margin: 0 }}>Export Notes</h2>
          <button type="button" aria-label="Close" onClick={onClose} disabled={busy} style={{ border: 0, background: "transparent", cursor: "pointer" }}><X size={20}/></button>
        </div>
        <p style={{ fontSize: 12, color: "#716d80" }}>Export the whole notebook sheet, including content outside the viewport.</p>
        <div style={{ display: "grid", gap: 12, marginTop: 18 }}>
          <strong style={{ fontSize: 13 }}>Format</strong>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            <label style={{ ...option, borderColor: options.format === "pdf" ? "#5b4cf0" : "#e0dbea" }}><input type="radio" name="export-format" checked={options.format === "pdf"} onChange={() => change("format", "pdf")}/><FileText size={18}/> PDF</label>
            <label style={{ ...option, borderColor: options.format === "png" ? "#5b4cf0" : "#e0dbea" }}><input type="radio" name="export-format" checked={options.format === "png"} onChange={() => change("format", "png")}/><Image size={18}/> PNG</label>
          </div>
          {options.format === "pdf" && (
            <>
              <strong style={{ fontSize: 13 }}>PDF layout</strong>
              <label style={option}>
                <input type="radio" name="pdf-layout" checked={options.pdfLayout === "compact"}
                  onChange={() => change("pdfLayout", "compact")}/>
                <span><strong>Fit to written content</strong><br/><small style={{ color: "#716d80" }}>Trim empty space after the last drawing or equation.</small></span>
              </label>
              <label style={option}>
                <input type="radio" name="pdf-layout" checked={options.pdfLayout === "full"}
                  onChange={() => change("pdfLayout", "full")}/>
                <span><strong>Full notebook sheet</strong><br/><small style={{ color: "#716d80" }}>Keep the entire long page for archiving.</small></span>
              </label>
            </>
          )}
          <strong style={{ fontSize: 13 }}>Content</strong>
          <label style={option}><input type="radio" name="export-scope" checked={options.scope === "current"} onChange={() => change("scope", "current")}/> Current page</label>
          <label style={option}><input type="radio" name="export-scope" checked={options.scope === "all"} onChange={() => change("scope", "all")}/> All active pages</label>
          <label style={option}><input type="checkbox" checked={options.linedPaper} onChange={(e) => change("linedPaper", e.target.checked)}/> Include lined paper</label>
          <strong style={{ fontSize: 13 }}>Quality</strong>
          <select value={options.quality} onChange={(e) => change("quality", e.target.value as MathAIExportOptions["quality"])} style={{ padding: 10, border: "1px solid #e0dbea", borderRadius: 8 }}>
            <option value="standard">Standard (1×)</option>
            <option value="high">High (2×)</option>
          </select>
          <p style={{ fontSize: 11, color: "#777385", lineHeight: 1.5, margin: 0 }}>
            Full PDF sheets are divided into A4 pages. Compact PDFs keep the notebook header and content through the last drawing, plus a margin. PNG export always retains the full page. The lined paper is still an approximation.
          </p>
          {error && <p role="alert" style={{ color: "#b42332", fontSize: 12 }}>{error}</p>}
          {message && <p role="status" style={{ color: "#186b48", fontSize: 12 }}>{message}</p>}
          <button type="button" onClick={exportNow} disabled={busy} style={{ display: "flex", gap: 8, alignItems: "center", justifyContent: "center", background: "#5b4cf0", color: "white", border: 0, borderRadius: 9, padding: 13, cursor: busy ? "wait" : "pointer" }}><Download size={17}/>{busy ? "Exporting..." : "Export notes"}</button>
        </div>
      </section>
    </div>
  );
}
