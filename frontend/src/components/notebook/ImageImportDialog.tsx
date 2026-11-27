import { useEffect, useRef, useState, type ChangeEvent, type CSSProperties, type PointerEvent } from "react";
import { Crop, ImagePlus, Lock, RotateCcw, RotateCw, Scaling, Upload, X } from "lucide-react";
import type {
  Editor,
  TLImageShape,
  TLShapeId,
} from "tldraw";
import {
  insertNotebookImage,
  loadImageFile,
  renderRotatedImage,
  rotatedDimensions,
  type CropRect,
  type ImageEditOptions,
} from "../../services/mathaiImageImport";

type Props = {
  editor: Editor;
  onClose: () => void;
  editShapeId?: TLShapeId;
};
type Handle = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w" | "move";
type Tab = "crop" | "resize" | "rotate";

const FULL: CropRect = { x: 0, y: 0, w: 1, h: 1 };
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const button: CSSProperties = { border: "1px solid #d8d1f3", borderRadius: 8, padding: "9px 12px", background: "#f4f1ff", color: "#4936bf", fontWeight: 600, cursor: "pointer" };

export default function ImageImportDialog({ editor, onClose, editShapeId }: Props) {
  const fileInput = useRef<HTMLInputElement>(null);
  const previewBox = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const drag = useRef<{ handle: Handle; originX: number; originY: number; crop: CropRect } | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [preview, setPreview] = useState("");
  const [rotation, setRotation] = useState<ImageEditOptions["rotation"]>(0);
  const [crop, setCrop] = useState<CropRect>(FULL);
  const [tab, setTab] = useState<Tab>("crop");
  const [width, setWidth] = useState(480);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");


useEffect(() => {
  if (!editShapeId) return;

  let cancelled = false;

  const loadSelectedImage = async () => {
    setBusy(true);
    setError("");

    try {
      const shape = editor.getShape(editShapeId);

      if (!shape || shape.type !== "image") {
        throw new Error("Image not found.");
      }

      const imageShape = shape as TLImageShape;

      const asset = imageShape.props.assetId
        ? editor.getAsset(imageShape.props.assetId)
        : null;

      if (!asset || asset.type !== "image" || !asset.props.src) {
        throw new Error("Original image data is unavailable.");
      }

      // For images edited previously, use the preserved
      // source instead of the already-cropped version.
      const savedOriginal =
        shape.meta.mathaiOriginalImage;

      const source =
        typeof savedOriginal === "string"
          ? savedOriginal
          : asset.props.src;

      const response = await fetch(source);

      if (!response.ok) {
        throw new Error("Could not read this image.");
      }

      const blob = await response.blob();

      const mime =
        blob.type === "image/png" ||
        blob.type === "image/webp"
          ? blob.type
          : "image/jpeg";

      const selectedFile = new File(
        [blob],
        "mathai-selected-image",
        { type: mime }
      );

      const decoded = await loadImageFile(selectedFile);

      if (cancelled) return;

      setFile(selectedFile);
      setImage(decoded);
      setRotation(0);
      setCrop({ x: 0, y: 0, w: 1, h: 1 });
      setWidth(Math.round(imageShape.props.w));
      setTab("crop");
    } catch (error) {
      if (!cancelled) {
        setError(
          error instanceof Error
            ? error.message
            : "Unable to edit image."
        );
      }
    } finally {
      if (!cancelled) setBusy(false);
    }
  };

  void loadSelectedImage();

  return () => {
    cancelled = true;
  };
}, [editor, editShapeId]);

  useEffect(() => { imageRef.current = image; }, [image]);
  useEffect(() => {
    if (!image) { setPreview(""); return; }
    try { setPreview(renderRotatedImage(image, rotation).toDataURL("image/png")); }
    catch { setError("Unable to preview this image."); }
  }, [image, rotation]);

  const chooseFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const next = event.target.files?.[0];
    event.target.value = "";
    if (!next || busy) return;
    setError("");
    setBusy(true);
    try {
      const decoded = await loadImageFile(next);
      setFile(next);
      setImage(decoded);
      setRotation(0);
      setCrop(FULL);
      setWidth(Math.min(480, decoded.naturalWidth));
      setTab("crop");
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to open file."); }
    finally { setBusy(false); }
  };

  const turn = (direction: -1 | 1) => {
    setRotation(r => (((r + 360 + direction * 90) % 360) as ImageEditOptions["rotation"]));
    setCrop(FULL); // A rotated crop has different axes; reset to avoid surprise clipping.
  };

  const pointerDown = (event: PointerEvent<HTMLDivElement>, handle: Handle) => {
    if (!previewBox.current) return;
    event.preventDefault();
    event.stopPropagation();
    const rect = previewBox.current.getBoundingClientRect();
    drag.current = { handle, originX: (event.clientX - rect.left) / rect.width, originY: (event.clientY - rect.top) / rect.height, crop: { ...crop } };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const pointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!drag.current || !previewBox.current) return;
    event.preventDefault();
    const rect = previewBox.current.getBoundingClientRect();
    const dx = (event.clientX - rect.left) / rect.width - drag.current.originX;
    const dy = (event.clientY - rect.top) / rect.height - drag.current.originY;
    const { handle, crop: start } = drag.current;
    const min = 0.035;
    let left = start.x, right = start.x + start.w, top = start.y, bottom = start.y + start.h;
    if (handle === "move") {
      const x = clamp(start.x + dx, 0, 1 - start.w);
      const y = clamp(start.y + dy, 0, 1 - start.h);
      setCrop({ x, y, w: start.w, h: start.h });
      return;
    }
    if (handle.includes("w")) left = clamp(start.x + dx, 0, right - min);
    if (handle.includes("e")) right = clamp(start.x + start.w + dx, left + min, 1);
    if (handle.includes("n")) top = clamp(start.y + dy, 0, bottom - min);
    if (handle.includes("s")) bottom = clamp(start.y + start.h + dy, top + min, 1);
    setCrop({ x: left, y: top, w: right - left, h: bottom - top });
  };
  const pointerUp = () => { drag.current = null; };

  const insert = async () => {
    if (!file || !image || busy) return;
    setBusy(true); setError("");
    try {
      await insertNotebookImage(
  editor,
  file,
  { crop, rotation, displayWidth: width },
  editShapeId
);
      onClose();
    } catch (err) { setError(err instanceof Error ? err.message : "Unable to insert image."); }
    finally { setBusy(false); }
  };

  const aspect = image ? rotatedDimensions(image, rotation) : { width: 1, height: 1 };
  const cropRatio = (aspect.width * crop.w) / (aspect.height * crop.h);
  const height = Math.max(1, Math.round(width / cropRatio));
  const handles: Handle[] = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];
  const positions: Record<Handle, CSSProperties> = {
    nw: { left: 0, top: 0 }, n: { left: "50%", top: 0 }, ne: { left: "100%", top: 0 },
    e: { left: "100%", top: "50%" }, se: { left: "100%", top: "100%" },
    s: { left: "50%", top: "100%" }, sw: { left: 0, top: "100%" },
    w: { left: 0, top: "50%" }, move: {},
  };

  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 10020, background: "#171524aa", display: "grid", placeItems: "center", padding: 16 }}>
      <section role="dialog" aria-modal="true" aria-label="Import and edit image" style={{ background: "white", color: "#292537", borderRadius: 16, width: "min(750px,100%)", maxHeight: "94vh", overflowY: "auto", padding: 22, boxShadow: "0 16px 65px #0003" }}>
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
          <div><h2 style={{ margin: 0, fontSize: 19 }}>
  {editShapeId ? "Edit Image" : "Import Image"}
</h2><p style={{ margin: "5px 0", color: "#6a6677", fontSize: 12 }}>Crop, resize and rotate before inserting into your notebook.</p></div>
          <button type="button" disabled={busy} onClick={onClose} aria-label="Close" style={{ border: 0, background: "transparent", cursor: "pointer" }}><X size={20}/></button>
        </header>
        <input ref={fileInput} type="file" hidden accept="image/png,image/jpeg,image/webp" onChange={chooseFile}/>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", margin: "15px 0" }}>
          <button type="button" disabled={busy} onClick={() => fileInput.current?.click()} style={button}><Upload size={15} style={{ verticalAlign: "middle", marginRight: 6 }}/>{file ? "Change image" : "Choose image"}</button>
          <span style={{ fontSize: 11, color: "#777385" }}>{file ? file.name : "PNG, JPG or WebP · 10 MB max"}</span>
        </div>
        {image && <>
          <nav aria-label="Image editing tools" style={{ display: "flex", gap: 7, marginBottom: 14 }}>
            {([ ["crop", "Crop", Crop], ["resize", "Resize", Scaling], ["rotate", "Rotate", RotateCw] ] as const).map(([key, label, Icon]) =>
              <button key={key} type="button" onClick={() => setTab(key)} style={{ ...button, display: "flex", gap: 6, alignItems: "center", background: tab === key ? "#5b4cf0" : "#f4f1ff", color: tab === key ? "#fff" : "#4936bf" }}><Icon size={15}/>{label}</button>)}
          </nav>
          <div style={{ background: "#e9e8ed", padding: 16, borderRadius: 12, minHeight: 240, display: "grid", placeItems: "center" }}>
            <div ref={previewBox} style={{ position: "relative", display: "inline-block", width: "fit-content", maxWidth: "100%", lineHeight: 0, userSelect: "none" }}>
              <img src={preview} alt="Image editing preview" draggable={false} style={{ display: "block", maxWidth: "100%", maxHeight: 330, width: "auto", height: "auto", pointerEvents: "none" }}/>
              {tab === "crop" && <>
                <div style={{ position: "absolute", inset: 0, pointerEvents: "none", boxShadow: "inset 0 0 0 9999px #17152460" }}/>
                <div onPointerDown={e => pointerDown(e, "move")} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={pointerUp}
                  style={{ position: "absolute", left: `${crop.x * 100}%`, top: `${crop.y * 100}%`, width: `${crop.w * 100}%`, height: `${crop.h * 100}%`, outline: "2px solid #5b4cf0", cursor: "move", touchAction: "none", background: "#ffffff18", boxShadow: "0 0 0 9999px #17152455" }}>
                  {handles.map(h => <div key={h} onPointerDown={e => { e.stopPropagation(); pointerDown(e, h); }} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={pointerUp}
                    style={{ position: "absolute", ...positions[h], width: 13, height: 13, background: "#fff", border: "2px solid #5b4cf0", borderRadius: 3, transform: "translate(-50%, -50%)", cursor: `${h}-resize`, touchAction: "none" }} />)}
                </div>
              </>}
            </div>
          </div>
          {tab === "crop" && <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginTop: 11 }}>
            <span style={{ fontSize: 12, color: "#6b6878" }}>Drag the corners or edges to crop. Drag inside to move the crop.</span>
            <button type="button" onClick={() => setCrop(FULL)} style={button}>Reset crop</button>
          </div>}
          {tab === "resize" && <div style={{ marginTop: 15 }}>
            <label htmlFor="mathai-image-width" style={{ fontSize: 12, fontWeight: 700 }}>Width on notebook (px)</label>
            <input id="mathai-image-width" type="number" min={60} max={1400} value={width} onChange={e => setWidth(clamp(Number(e.target.value) || 60, 60, 1400))} style={{ display: "block", marginTop: 7, padding: 9, border: "1px solid #d8d1f3", borderRadius: 8, width: 130 }}/>
            <p style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: "#6b6878" }}><Lock size={14}/> Height adjusts automatically: {height} px (aspect ratio locked)</p>
          </div>}
          {tab === "rotate" && <div style={{ display: "flex", alignItems: "center", gap: 9, marginTop: 13 }}>
            <button type="button" style={button} onClick={() => turn(-1)}><RotateCcw size={15} style={{ verticalAlign: "middle" }}/> Left 90°</button>
            <button type="button" style={button} onClick={() => turn(1)}><RotateCw size={15} style={{ verticalAlign: "middle" }}/> Right 90°</button>
            <span style={{ fontSize: 12, color: "#777385" }}>Rotation: {rotation}° (resets crop)</span>
          </div>}
          <p style={{ fontSize: 12, color: "#777385", marginBottom: 0 }}>Final notebook size: {width} × {height} px. Original photo remains unchanged on your computer.</p>
        </>}
        {!image && <div style={{ minHeight: 180, border: "1px dashed #b9addf", borderRadius: 12, background: "#fbfaff", display: "grid", placeItems: "center", gap: 6, padding: 16, color: "#5b4cf0" }}><ImagePlus size={35}/>Choose a picture to preview and edit</div>}
        {error && <p role="alert" style={{ color: "#b42318", fontSize: 13 }}>{error}</p>}
        <footer style={{ display: "flex", justifyContent: "flex-end", gap: 9, marginTop: 20 }}>
          <button type="button" disabled={busy} onClick={onClose} style={{ ...button, background: "white", color: "#59526a" }}>Cancel</button>
          <button type="button" disabled={!image || busy} onClick={insert} style={{ ...button, background: "#5b4cf0", color: "white", opacity: !image || busy ? 0.5 : 1 }}>{busy ? "Processing…" : "Insert into notebook"}</button>
        </footer>
      </section>
    </div>
  );
}
