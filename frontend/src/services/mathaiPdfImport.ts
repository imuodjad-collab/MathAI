
import {
  AssetRecordType,
  createShapeId,
  type Editor,
} from "tldraw";

import * as pdfjsLib from "pdfjs-dist";

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url
).toString();

export const PDF_IMPORT_MAX_PAGES = 12;
export const PDF_IMPORT_MAX_BYTES =
  15 * 1024 * 1024;

type PreparedPage = {
  src: string;
  width: number;
  height: number;
};

function toJpegDataUrl(
  canvas: HTMLCanvasElement
): string {
  const data = canvas.toDataURL(
    "image/jpeg",
    0.75
  );

  if (
    !data.startsWith(
      "data:image/jpeg;base64,"
    )
  ) {
    throw new Error(
      "Unable to encode a PDF page as an image."
    );
  }

  return data;
}

export async function insertPdfAsContinuousSheet(
  editor: Editor,
  file: File,
  options: {
    displayWidth: number;
    onProgress?: (
      completed: number,
      total: number
    ) => void;
  }
): Promise<{
  pages: number;
  bottom: number;
}> {
  if (
    file.size === 0 ||
    file.size > PDF_IMPORT_MAX_BYTES
  ) {
    throw new Error(
      "Choose a PDF no larger than 15 MB."
    );
  }

  if (
    !file.name.toLowerCase().endsWith(".pdf") &&
    file.type !== "application/pdf"
  ) {
    throw new Error(
      "Choose a PDF document."
    );
  }

  const raw = new Uint8Array(
    await file.arrayBuffer()
  );

  if (
    String.fromCharCode(
      ...raw.subarray(0, 5)
    ) !== "%PDF-"
  ) {
    throw new Error(
      "This file does not have a valid PDF signature."
    );
  }

  const originalPageId =
    editor.getCurrentPageId();

  const loadingTask =
    pdfjsLib.getDocument({
      data: raw,
    });

  let pdf:
    | Awaited<typeof loadingTask.promise>
    | null = null;

  const prepared: PreparedPage[] = [];

  try {
    pdf = await loadingTask.promise;

    const count = pdf.numPages;

    if (
      count < 1 ||
      count > PDF_IMPORT_MAX_PAGES
    ) {
      throw new Error(
        `This version supports 1–${PDF_IMPORT_MAX_PAGES} PDF pages per import (found ${count}).`
      );
    }

    for (
      let index = 1;
      index <= count;
      index++
    ) {
      const page = await pdf.getPage(index);

      const base = page.getViewport({
        scale: 1,
      });

      const scale = Math.min(
        1.5,
        1000 / base.width
      );

      const viewport = page.getViewport({
        scale,
      });

      const canvas =
        document.createElement("canvas");

      canvas.width = Math.ceil(
        viewport.width
      );

      canvas.height = Math.ceil(
        viewport.height
      );

      if (
        canvas.width * canvas.height >
        3_500_000
      ) {
        throw new Error(
          `PDF page ${index} is too large to render safely.`
        );
      }

      const context = canvas.getContext(
        "2d",
        { alpha: false }
      );

      if (!context) {
        throw new Error(
          "Canvas rendering is unavailable."
        );
      }

      context.fillStyle = "#ffffff";

      context.fillRect(
        0,
        0,
        canvas.width,
        canvas.height
      );

      await page.render({
        canvas,
        canvasContext: context,
        viewport,
      }).promise;

      prepared.push({
        src: toJpegDataUrl(canvas),
        width: canvas.width,
        height: canvas.height,
      });

      page.cleanup();

      options.onProgress?.(
        index,
        count
      );
    }
  } catch (error) {
    throw error instanceof Error
      ? error
      : new Error(
          "This PDF could not be read."
        );
  } finally {
    if (pdf) {
      await pdf.cleanup();
    } else {
      await loadingTask.destroy();
    }
  }

  if (
    editor.getCurrentPageId() !==
    originalPageId
  ) {
    throw new Error(
      "The active notebook page changed during import."
    );
  }

  const width = Math.max(
    220,
    Math.min(
      900,
      options.displayWidth
    )
  );

  const scroll =
    document.querySelector<HTMLElement>(
      ".paper-scroll"
    );

  const area =
    document.querySelector<HTMLElement>(
      ".paper-editor-area"
    );

  const paper =
    document.querySelector<HTMLElement>(
      ".paper-page"
    );

  const offset =
    area && paper
      ? area.getBoundingClientRect().top -
        paper.getBoundingClientRect().top
      : 0;

  const currentBottom = editor
    .getCurrentPageShapes()
    .reduce((maximum, shape) => {
      const bounds =
        editor.getShapePageBounds(shape);

      return Math.max(
        maximum,
        bounds?.maxY ?? 0
      );
    }, 0);

  let y = Math.max(
    currentBottom + 45,
    (scroll?.scrollTop ?? 0) +
      160 -
      offset,
    80
  );

  const assetRecords:
    Parameters<Editor["createAssets"]>[0] = [];

  const shapeRecords:
    Parameters<Editor["createShapes"]>[0] = [];

  const createdShapeIds:
    ReturnType<typeof createShapeId>[] = [];

  prepared.forEach((page, index) => {
    const displayH =
      width * (page.height / page.width);

    const assetId =
      AssetRecordType.createId();

    assetRecords.push({
      id: assetId,
      typeName: "asset",
      type: "image",
      props: {
        name:
          `${file.name} — PDF page ${index + 1}`,
        src: page.src,
        w: page.width,
        h: page.height,
        mimeType: "image/jpeg",
        isAnimated: false,
      },
      meta: {},
    });

    const shapeId = createShapeId();

    createdShapeIds.push(shapeId);

    shapeRecords.push({
      id: shapeId,
      type: "image",
      isLocked: false,
      x: 45,
      y,
      props: {
        assetId,
        w: width,
        h: displayH,
      },
      meta: {
        mathaiPdfPage: index + 1,
        mathaiPdfFilename: file.name,
      },
    });

    y += displayH + 28;
  });

  editor.createAssets(assetRecords);
  editor.createShapes(shapeRecords);

  // Leave the notebook in selection mode.
  editor.setCurrentTool("select");

  // Selecting every image at once can make it
  // harder to manipulate individual PDF pages.
  // Select only the first imported page.
  if (createdShapeIds.length > 0) {
    editor.select(createdShapeIds[0]);
  }

  return {
    pages: prepared.length,
    bottom: y + offset + 100,
  };
}
