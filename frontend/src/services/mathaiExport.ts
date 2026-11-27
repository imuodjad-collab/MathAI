import { Box, type Editor, type TLPageId } from "tldraw";
import { jsPDF } from "jspdf";
import JSZip from "jszip";
import type { NotebookLibrary } from "./notebookLibrary";

export type ExportFormat = "pdf" | "png";
export type ExportScope = "current" | "all";
export type ExportQuality = "standard" | "high";
export type PDFLayout = "full" | "compact";

export type MathAIExportOptions = {
  format: ExportFormat;
  scope: ExportScope;
  quality: ExportQuality;
  linedPaper: boolean;
  pdfLayout: PDFLayout;
};

type PageInfo = { id: TLPageId; name: string };

function fileSafe(value: string) {
  return value.replace(/[\\/:*?"<>|\x00-\x1F]/g, "-").trim().slice(0, 75) || "Untitled";
}

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

async function loadImage(blob: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    // Image has decoded; caller draws it synchronously before URL is revoked.
    // Decoded pixels remain available to drawImage.
    URL.revokeObjectURL(url);
  }
}

function getPaperGeometry() {
  const paper = document.querySelector<HTMLElement>(".paper-page");
  const area = document.querySelector<HTMLElement>(".paper-editor-area");
  if (!paper || !area) throw new Error("Cannot locate the notebook sheet. Open a page first.");
  const p = paper.getBoundingClientRect();
  const a = area.getBoundingClientRect();
  if (!p.width || !paper.scrollHeight) throw new Error("Notebook sheet has no dimensions.");
  return {
    width: Math.ceil(p.width),
    height: Math.ceil(paper.scrollHeight),
    editorX: a.left - p.left,
    editorY: a.top - p.top,
    editorWidth: a.width,
    editorHeight: a.height,
  };
}

async function renderPage(
  editor: Editor,
  page: PageInfo,
  options: MathAIExportOptions,
  geometry: ReturnType<typeof getPaperGeometry>
): Promise<HTMLCanvasElement> {
  editor.setCurrentPage(page.id);
  // Wait for tldraw's page selection to propagate.
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

  const ratio = options.quality === "high" ? 2 : 1;
  const width = Math.ceil(geometry.width * ratio);
  const height = Math.ceil(geometry.height * ratio);
  if (width * height > 55_000_000) {
    throw new Error("The page is too large for a single image. Choose Standard quality.");
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Your browser could not create an export canvas.");
  ctx.scale(ratio, ratio);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, geometry.width, geometry.height);

  if (options.linedPaper) {
    ctx.lineWidth = 1;
    ctx.strokeStyle = "#e6e7ed";
    for (let y = 100; y < geometry.height - 35; y += 32) {
      ctx.beginPath();
      ctx.moveTo(32, y + 0.5);
      ctx.lineTo(geometry.width - 32, y + 0.5);
      ctx.stroke();
    }
  }

  ctx.fillStyle = "#56516b";
  ctx.font = "600 12px Arial, sans-serif";
  ctx.fillText("MATHEMATICS", 35, 42);
  ctx.textAlign = "right";
  ctx.fillText(page.name, geometry.width - 35, 42);
  ctx.textAlign = "center";
  ctx.font = "11px Arial, sans-serif";
  ctx.fillStyle = "#aaa6b4";
  ctx.fillText("End of page", geometry.width / 2, geometry.height - 16);
  ctx.textAlign = "left";

  const shapes = [...editor.getCurrentPageShapeIds()];
  if (shapes.length) {
    // Export the whole notebook coordinate space, not the viewport.
    // tldraw bounds are in page coordinates, relative to the drawing area.
    const rendered = await editor.toImage(shapes, {
      format: "png",
      background: false,
      darkMode: false,
      pixelRatio: ratio,
      padding: 0,
      bounds: new Box(
        0,
        0,
        Math.max(1, geometry.editorWidth),
        Math.max(1, geometry.editorHeight)
      ),
    });
    const img = await loadImage(rendered.blob);
    ctx.drawImage(
      img,
      geometry.editorX,
      geometry.editorY,
      geometry.editorWidth,
      geometry.editorHeight
    );
  }
  return canvas;
}

/**
 * Returns the bottom of the actual written content in notebook paper coordinates.
 * Include the notebook header and a little space below the last visible shape.
 * Keeps the entire sheet if bounds are unavailable, to avoid silently losing notes.
 */
function getContentBottom(
  editor: Editor,
  geometry: ReturnType<typeof getPaperGeometry>
): number {
  const shapeIds = [...editor.getCurrentPageShapeIds()];
  const bounds = shapeIds
    .map((id) => editor.getShapePageBounds(id))
    .filter((box): box is Box => box !== undefined);

  if (!bounds.length) return 220; // Header + margin for an empty page.

  const bottom = Math.max(...bounds.map((b) => b.maxY));
  if (!Number.isFinite(bottom)) return geometry.height;

  return Math.min(
    geometry.height,
    Math.max(220, Math.ceil(geometry.editorY + bottom + 100))
  );
}

function cropCanvasHeight(source: HTMLCanvasElement, desiredHeight: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = source.width;
  canvas.height = Math.min(source.height, Math.max(1, Math.ceil(desiredHeight)));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Unable to prepare the compact PDF image.");
  ctx.drawImage(source, 0, 0, source.width, canvas.height, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function canvasBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("PNG encoding failed.")), "image/png")
  );
}

function appendCanvasToPdf(pdf: jsPDF, canvas: HTMLCanvasElement, firstPage: boolean) {
  const a4WidthMm = 210;
  const a4HeightMm = 297;
  const pxPerMm = canvas.width / a4WidthMm;
  const sliceHeight = Math.floor(a4HeightMm * pxPerMm);
  for (let top = 0; top < canvas.height; top += sliceHeight) {
    if (!firstPage || top !== 0) pdf.addPage();
    const segment = document.createElement("canvas");
    segment.width = canvas.width;
    segment.height = Math.min(sliceHeight, canvas.height - top);
    const ctx = segment.getContext("2d");
    if (!ctx) throw new Error("Unable to prepare a PDF page.");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, segment.width, segment.height);
    ctx.drawImage(canvas, 0, top, canvas.width, segment.height, 0, 0, canvas.width, segment.height);
    pdf.addImage(segment.toDataURL("image/png"), "PNG", 0, 0, a4WidthMm, segment.height / pxPerMm);
  }
}

export async function exportMathAINotes(
  editor: Editor,
  library: NotebookLibrary,
  options: MathAIExportOptions,
): Promise<number> {
  const originalPage = editor.getCurrentPageId();
  const available = new Set(editor.getPages().map((p) => p.id));
  const visibleFolders = new Set(library.folders.filter((f) => !f.trashed).map((f) => f.id));
  const visibleIds = new Set(library.pages
    .filter((p) => !p.trashed && visibleFolders.has(p.folderId))
    .map((p) => p.id));
  const selectedPages = editor.getPages().filter((p) => available.has(p.id) && visibleIds.has(p.id) &&
    (options.scope === "all" || p.id === originalPage));
  if (!selectedPages.length) throw new Error("No active notebook pages found to export.");

  const geometry = getPaperGeometry();
  try {
    if (options.format === "pdf") {
      const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4", compress: true });
      for (const [index, page] of selectedPages.entries()) {
        const canvas = await renderPage(editor, page, options, geometry);
        const contentBottom = options.pdfLayout === "compact"
          ? getContentBottom(editor, geometry)
          : geometry.height;
        const finalCanvas = options.pdfLayout === "compact"
          ? cropCanvasHeight(canvas, contentBottom * (options.quality === "high" ? 2 : 1))
          : canvas;
        appendCanvasToPdf(pdf, finalCanvas, index === 0);
      }
      pdf.save(options.scope === "all" ? "MathAI-All-Pages.pdf" : `${fileSafe(selectedPages[0].name)}.pdf`);
    } else if (selectedPages.length === 1) {
      const canvas = await renderPage(editor, selectedPages[0], options, geometry);
      saveBlob(await canvasBlob(canvas), `${fileSafe(selectedPages[0].name)}.png`);
    } else {
      const zip = new JSZip();
      for (const [index, page] of selectedPages.entries()) {
        const canvas = await renderPage(editor, page, options, geometry);
        const filename = `${String(index + 1).padStart(3, "0")}-${fileSafe(page.name)}.png`;
        zip.file(filename, await canvasBlob(canvas));
      }
      saveBlob(await zip.generateAsync({ type: "blob" }), "MathAI-All-Pages-PNG.zip");
    }
    return selectedPages.length;
  } finally {
    editor.setCurrentPage(originalPage);
  }
}
