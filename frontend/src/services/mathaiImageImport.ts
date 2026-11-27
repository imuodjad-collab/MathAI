
import {
  AssetRecordType,
  createShapeId,
  type Editor,
  type TLShapeId,
} from "tldraw";

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_LONG_EDGE = 2200;
const MAX_EMBEDDED_BYTES = 3 * 1024 * 1024;

export type CropRect = {
  x: number;
  y: number;
  w: number;
  h: number;
};

export type ImageEditOptions = {
  crop: CropRect;
  rotation: 0 | 90 | 180 | 270;
  displayWidth: number;
};

const FULL_CROP: CropRect = {
  x: 0,
  y: 0,
  w: 1,
  h: 1,
};

const clamp = (
  value: number,
  minimum: number,
  maximum: number
) => Math.min(maximum, Math.max(minimum, value));

export async function loadImageFile(
  file: File
): Promise<HTMLImageElement> {
  if (
    !["image/png", "image/jpeg", "image/webp"].includes(
      file.type
    )
  ) {
    throw new Error(
      "Only PNG, JPG and WebP images are supported."
    );
  }

  if (file.size > MAX_FILE_BYTES) {
    throw new Error(
      "Image must be 10 MB or smaller."
    );
  }

  const url = URL.createObjectURL(file);

  try {
    const image = new Image();
    image.decoding = "async";

    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () =>
        reject(
          new Error("The image could not be decoded.")
        );

      image.src = url;
    });

    if (
      !image.naturalWidth ||
      !image.naturalHeight ||
      image.naturalWidth * image.naturalHeight >
        100_000_000
    ) {
      throw new Error(
        "Image dimensions are invalid or too large."
      );
    }

    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function rotatedDimensions(
  image: HTMLImageElement,
  rotation: ImageEditOptions["rotation"]
) {
  if (rotation === 90 || rotation === 270) {
    return {
      width: image.naturalHeight,
      height: image.naturalWidth,
    };
  }

  return {
    width: image.naturalWidth,
    height: image.naturalHeight,
  };
}

export function renderRotatedImage(
  image: HTMLImageElement,
  rotation: ImageEditOptions["rotation"]
): HTMLCanvasElement {
  const { width, height } = rotatedDimensions(
    image,
    rotation
  );

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error(
      "Image canvas is unavailable."
    );
  }

  context.translate(width / 2, height / 2);
  context.rotate((rotation * Math.PI) / 180);

  context.drawImage(
    image,
    -image.naturalWidth / 2,
    -image.naturalHeight / 2
  );

  return canvas;
}

function blobFromCanvas(
  canvas: HTMLCanvasElement,
  mime: string,
  quality: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Image encoding failed."));
      },
      mime,
      quality
    );
  });
}

function dataUrlFromBlob(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(
          new Error("Could not store the image.")
        );
      }
    };

    reader.onerror = () =>
      reject(new Error("Could not read the image."));

    reader.readAsDataURL(blob);
  });
}

/* ===========================================
   INSERT OR UPDATE NOTEBOOK IMAGE
=========================================== */

export async function insertNotebookImage(
  editor: Editor,
  file: File,
  options?: ImageEditOptions,
  editShapeId?: TLShapeId
): Promise<void> {
  const startingPageId = editor.getCurrentPageId();

  // Capture the existing shape BEFORE any async work.
  const existing = editShapeId
    ? editor.getShape(editShapeId)
    : null;

  if (editShapeId) {
    if (!existing || existing.type !== "image") {
      throw new Error(
        "The selected image no longer exists."
      );
    }

    if (existing.parentId !== startingPageId) {
      throw new Error(
        "This image is not on the current notebook page."
      );
    }

    if (existing.isLocked) {
      throw new Error(
        "This image is locked. Unlock it before editing."
      );
    }
  }

  const image = await loadImageFile(file);

  const rotation = options?.rotation ?? 0;

  const rotated = renderRotatedImage(
    image,
    rotation
  );

  const crop = options?.crop ?? FULL_CROP;

  const left = clamp(crop.x, 0, 0.99);
  const top = clamp(crop.y, 0, 0.99);

  const right = clamp(
    crop.x + crop.w,
    left + 0.005,
    1
  );

  const bottom = clamp(
    crop.y + crop.h,
    top + 0.005,
    1
  );

  const sourceX = Math.round(
    left * rotated.width
  );

  const sourceY = Math.round(
    top * rotated.height
  );

  const sourceW = Math.max(
    1,
    Math.min(
      rotated.width - sourceX,
      Math.round(
        (right - left) * rotated.width
      )
    )
  );

  const sourceH = Math.max(
    1,
    Math.min(
      rotated.height - sourceY,
      Math.round(
        (bottom - top) * rotated.height
      )
    )
  );

  const scale = Math.min(
    1,
    MAX_LONG_EDGE /
      Math.max(sourceW, sourceH)
  );

  const width = Math.max(
    1,
    Math.round(sourceW * scale)
  );

  const height = Math.max(
    1,
    Math.round(sourceH * scale)
  );

  const canvas = document.createElement("canvas");

  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error(
      "Your browser cannot prepare this image."
    );
  }

  context.drawImage(
    rotated,
    sourceX,
    sourceY,
    sourceW,
    sourceH,
    0,
    0,
    width,
    height
  );

  let mimeType =
    file.type === "image/png"
      ? "image/png"
      : "image/jpeg";

  let blob = await blobFromCanvas(
    canvas,
    mimeType,
    0.85
  );

  if (blob.size > MAX_EMBEDDED_BYTES) {
    const flattened =
      document.createElement("canvas");

    flattened.width = width;
    flattened.height = height;

    const flat = flattened.getContext("2d");

    if (!flat) {
      throw new Error(
        "Could not compress image."
      );
    }

    flat.fillStyle = "#ffffff";
    flat.fillRect(0, 0, width, height);
    flat.drawImage(canvas, 0, 0);

    mimeType = "image/jpeg";

    blob = await blobFromCanvas(
      flattened,
      mimeType,
      0.74
    );
  }

  if (blob.size > MAX_EMBEDDED_BYTES) {
    throw new Error(
      "Image is too complex for reliable local storage."
    );
  }

  const processedSrc = await dataUrlFromBlob(blob);

  const displayW = clamp(
    options?.displayWidth ?? 480,
    60,
    1400
  );

  const displayH =
    displayW * (height / width);

  // Preserve the original source across repeated edits.
  // If the image has been edited already, do not
  // replace its original source with an older crop.
  const previouslySavedOriginal =
    existing?.meta.mathaiOriginalImage;

  const originalDataUrl =
    typeof previouslySavedOriginal === "string"
      ? previouslySavedOriginal
      : await dataUrlFromBlob(file);

  // Avoid switching the target page while processing.
  if (editor.getCurrentPageId() !== startingPageId) {
    throw new Error(
      "Notebook page changed while processing the image."
    );
  }

  if (editShapeId) {
    const current = editor.getShape(editShapeId);

    if (!current || current.type !== "image") {
      throw new Error(
        "The selected image was deleted during editing."
      );
    }

    if (current.parentId !== startingPageId) {
      throw new Error(
        "The image was moved to another notebook page."
      );
    }

    // Create one new asset for the edited pixels.
    const assetId = AssetRecordType.createId();

    editor.createAssets([
      {
        id: assetId,
        typeName: "asset",
        type: "image",
        props: {
          name: file.name,
          src: processedSrc,
          w: width,
          h: height,
          mimeType,
          isAnimated: false,
        },
        meta: {},
      },
    ]);

    const imageCountBefore = editor
      .getCurrentPageShapes()
      .filter((shape) => shape.type === "image")
      .length;

    // CRITICAL:
    // No createShape or createShapes here.
    // Same ID, same parent, same x/y, same stacking order.
    editor.updateShape({
      id: editShapeId,
      type: "image",
      props: {
        assetId,
        w: displayW,
        h: displayH,
      },
      meta: {
        ...current.meta,
        mathaiOriginalImage: originalDataUrl,
      },
    });

    const updated = editor.getShape(editShapeId);

    if (
      !updated ||
      updated.type !== "image" ||
      updated.props.assetId !== assetId
    ) {
      throw new Error(
        "Image update was not applied."
      );
    }

    const imageCountAfter = editor
      .getCurrentPageShapes()
      .filter((shape) => shape.type === "image")
      .length;

    console.log("[MathAI] Edited image:", {
      shapeId: editShapeId,
      imageCountBefore,
      imageCountAfter,
      sameShape: current.id === updated.id,
    });

    editor.setCurrentTool("select");
    editor.select(editShapeId);

    return;
  }

  /* ===========================================
     NEW IMAGE IMPORT
  =========================================== */

  const assetId = AssetRecordType.createId();

  editor.createAssets([
    {
      id: assetId,
      typeName: "asset",
      type: "image",
      props: {
        name: file.name,
        src: processedSrc,
        w: width,
        h: height,
        mimeType,
        isAnimated: false,
      },
      meta: {},
    },
  ]);

  const paperScroll =
    document.querySelector<HTMLElement>(
      ".paper-scroll"
    );

  const editorArea =
    document.querySelector<HTMLElement>(
      ".paper-editor-area"
    );

  const paper =
    document.querySelector<HTMLElement>(
      ".paper-page"
    );

  const areaOffset =
    editorArea && paper
      ? editorArea.getBoundingClientRect().top -
        paper.getBoundingClientRect().top
      : 0;

  const y = Math.max(
    15,
    (paperScroll?.scrollTop ?? 0) +
      140 -
      areaOffset
  );

  const shapeId = createShapeId();

  editor.createShape({
    id: shapeId,
    type: "image",
    isLocked: false,
    x: 100,
    y,
    props: {
      assetId,
      w: displayW,
      h: displayH,
    },
    meta: {
      mathaiOriginalImage: originalDataUrl,
    },
  });

  editor.setCurrentTool("select");
  editor.select(shapeId);
}
