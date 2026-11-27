
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
} from "react";

import { MathfieldElement } from "mathlive";
import katex from "katex";
import "katex/dist/katex.min.css";

import {
  Sigma,
  X,
  Camera,
  ImageUp,
  PencilLine,
  ScanLine,
  Upload,
  Trash2,
} from "lucide-react";

import HandwriteCanvas from "./HandwriteCanvas";

/* ==========================================
   TYPES
========================================== */

export type EquationStartMode =
  | "keyboard"
  | "latex"
  | "handwrite";

export type HandwriteSource =
  | "upload"
  | "camera"
  | "draw";

type Props = {
  initialLatex: string;
  isEditing: boolean;
  initialMode?: EquationStartMode;
  initialSource?: HandwriteSource;
  onSave: (latex: string) => void;
  onClose: () => void;
};

type MathKey = {
  label: string;
  latex: string;
  backspace?: boolean;
};

/* ==========================================
   MATHEMATICAL KEYBOARD
========================================== */

const numberKeys: MathKey[] = [
  ...["x", "n", "7", "8", "9"].map((v) => ({
    label: v,
    latex: v,
  })),
  { label: "÷", latex: "\\div " },
  { label: "e", latex: "e" },
  { label: "π", latex: "\\pi " },

  ...["y", "z", "4", "5", "6"].map((v) => ({
    label: v,
    latex: v,
  })),
  { label: "×", latex: "\\times " },
  { label: "x²", latex: "^{2}" },
  { label: "xⁿ", latex: "^{#0}" },

  ...["(", ")", "1", "2", "3"].map((v) => ({
    label: v,
    latex: v,
  })),
  { label: "−", latex: "-" },
  { label: "√", latex: "\\sqrt{#0}" },
  { label: "∫", latex: "\\int_{#0}^{#?}" },

  ...["<", ">", "0", ".", "="].map((v) => ({
    label: v,
    latex: v,
  })),
  { label: "+", latex: "+" },
  { label: "Σ", latex: "\\sum_{#0}^{#?}" },
  { label: "⌫", latex: "", backspace: true },
];

const functionKeys: MathKey[] = [
  { label: "a/b", latex: "\\frac{#0}{#?}" },
  { label: "√x", latex: "\\sqrt{#0}" },
  { label: "xⁿ", latex: "^{#0}" },
  { label: "xₙ", latex: "_{#0}" },
  { label: "∫", latex: "\\int_{#0}^{#?}" },
  { label: "Σ", latex: "\\sum_{#0}^{#?}" },
  { label: "lim", latex: "\\lim_{#0}" },
  ...["sin", "cos", "tan", "ln", "log"].map((v) => ({
    label: v,
    latex: `\\${v} `,
  })),
  { label: "∞", latex: "\\infty " },
  { label: "∂", latex: "\\partial " },
];

const letterKeys: MathKey[] =
  "abcdefghijklmnopqrstuvwxyz".split("").map((v) => ({
    label: v,
    latex: v,
  }));

const greekKeys: MathKey[] = [
  "alpha",
  "beta",
  "gamma",
  "delta",
  "epsilon",
  "theta",
  "lambda",
  "mu",
  "pi",
  "rho",
  "sigma",
  "tau",
  "phi",
  "omega",
  "Delta",
  "Omega",
].map((name) => ({
  label: name,
  latex: `\\${name} `,
}));

const shortcuts: MathKey[] = [
  { label: "a/b Fraction", latex: "\\frac{#0}{#?}" },
  { label: "√ Root", latex: "\\sqrt{#0}" },
  { label: "xⁿ Power", latex: "^{#0}" },
  { label: "∫ Integral", latex: "\\int_{#0}^{#?}" },
  { label: "Σ Sum", latex: "\\sum_{#0}^{#?}" },
];

/* ==========================================
   COMPONENT
========================================== */

export default function EquationDialog({
  initialLatex,
  isEditing,
  initialMode = "keyboard",
  initialSource = "draw",
  onSave,
  onClose,
}: Props) {
  /* ----------------------------------------
     REFS
  ---------------------------------------- */

  const fieldHostRef = useRef<HTMLDivElement>(null);
  const mathfieldRef = useRef<MathfieldElement | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const previewUrlRef = useRef<string | null>(null);

  const requestIdRef = useRef(0);
  const mountedRef = useRef(true);

  /* ----------------------------------------
     STATES
  ---------------------------------------- */

  const [mode, setMode] =
    useState<EquationStartMode>(initialMode);

  const [source, setSource] =
    useState<HandwriteSource>(initialSource);

  const [keyTab, setKeyTab] = useState("numbers");

  const [latex, setLatex] = useState(initialLatex);

  const [previewUrl, setPreviewUrl] =
    useState<string | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraLoading, setCameraLoading] = useState(false);
  const [videoReady, setVideoReady] = useState(false);
  const [cameraError, setCameraError] = useState("");

  const [hasDrawing, setHasDrawing] = useState(false);

  /* ==========================================
     CAMERA CLEANUP
  ========================================== */

  const stopCamera = useCallback(() => {
    // Invalidate any pending permission request.
    requestIdRef.current += 1;

    const stream = streamRef.current;
    streamRef.current = null;

    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.srcObject = null;
    }

    stream?.getTracks().forEach((track) => {
      track.stop();
    });

    if (mountedRef.current) {
      setCameraActive(false);
      setCameraLoading(false);
      setVideoReady(false);
    }
  }, []);

  /* ==========================================
     PHOTO STORAGE
  ========================================== */

  const replacePreview = useCallback(
    (url: string | null) => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }

      previewUrlRef.current = url;

      if (mountedRef.current) {
        setPreviewUrl(url);
      }
    },
    []
  );

  const deletePhoto = () => {
    stopCamera();
    replacePreview(null);
    setCameraError("");

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  /* ==========================================
     MATHLIVE
  ========================================== */

  useEffect(() => {
    const host = fieldHostRef.current;

    if (!host) return;

    window.mathVirtualKeyboard?.hide();

    const field = new MathfieldElement();

    field.value = initialLatex;
    field.mathVirtualKeyboardPolicy = "manual";
    field.className = "mathai-math-input";

    const handleInput = () => {
      setLatex(field.value);
    };

    field.addEventListener("input", handleInput);

    host.appendChild(field);
    mathfieldRef.current = field;

    return () => {
      window.mathVirtualKeyboard?.hide();

      field.removeEventListener("input", handleInput);
      field.remove();

      mathfieldRef.current = null;
    };
  }, [initialLatex]);

  /* ==========================================
     VIDEO CONNECTION

     IMPORTANT:
     The video element remains mounted.
     The stream is connected after React renders.
  ========================================== */

  useEffect(() => {
    if (
      !cameraActive ||
      source !== "camera" ||
      mode !== "handwrite"
    ) {
      return;
    }

    const video = videoRef.current;
    const stream = streamRef.current;

    if (!video || !stream) return;

    let cancelled = false;

    const handleReady = () => {
      if (
        !cancelled &&
        video.videoWidth > 0 &&
        video.videoHeight > 0
      ) {
        setVideoReady(true);
        setCameraError("");
      }
    };

    const handleVideoError = () => {
      if (!cancelled) {
        setCameraError(
          "The camera opened, but its preview could not load."
        );
      }
    };

    video.addEventListener("loadedmetadata", handleReady);
    video.addEventListener("playing", handleReady);
    video.addEventListener("error", handleVideoError);

    video.srcObject = stream;

    video.play().catch(() => {
      if (!cancelled) {
        setCameraError(
          "Unable to play the camera preview."
        );
      }
    });

    return () => {
      cancelled = true;

      video.removeEventListener(
        "loadedmetadata",
        handleReady
      );

      video.removeEventListener("playing", handleReady);
      video.removeEventListener("error", handleVideoError);
    };
  }, [cameraActive, source, mode]);

  /* ==========================================
     UNMOUNT CLEANUP
  ========================================== */

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;

      requestIdRef.current += 1;

      streamRef.current?.getTracks().forEach((track) => {
        track.stop();
      });

      streamRef.current = null;

      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }

      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
      }

      window.mathVirtualKeyboard?.hide();
    };
  }, []);

  /* ==========================================
     SWITCH MODES
  ========================================== */

  const changeMode = (next: EquationStartMode) => {
    if (mode === "handwrite" && next !== "handwrite") {
      stopCamera();
    }

    setMode(next);
  };

  const changeSource = (next: HandwriteSource) => {
    stopCamera();
    setCameraError("");
    setSource(next);
  };

  /* ==========================================
     START CAMERA
  ========================================== */

  const startCamera = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        "Camera access requires HTTPS or localhost."
      );
      return;
    }

    stopCamera();

    setVideoReady(false);
    setCameraError("");
    setCameraLoading(true);

    const requestId = ++requestIdRef.current;

    try {
      const stream =
        await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: {
              ideal: "environment",
            },
          },
        });

      // If the user closed the popup or changed tabs,
      // immediately release this newly opened stream.
      if (
        !mountedRef.current ||
        requestId !== requestIdRef.current
      ) {
        stream.getTracks().forEach((track) => {
          track.stop();
        });
        return;
      }

      streamRef.current = stream;

      // React's effect will attach this stream
      // to the permanently mounted video element.
      setCameraActive(true);
      setCameraLoading(false);
    } catch (error) {
      if (
        !mountedRef.current ||
        requestId !== requestIdRef.current
      ) {
        return;
      }

      console.error("MathAI camera error:", error);

      setCameraError(
        "Could not open camera. Check browser permission or close other apps using it."
      );

      setCameraLoading(false);
    }
  };

  /* ==========================================
     CAPTURE PHOTO
  ========================================== */

  const capturePhoto = () => {
    const video = videoRef.current;

    if (
      !video ||
      !videoReady ||
      video.videoWidth === 0 ||
      video.videoHeight === 0
    ) {
      setCameraError(
        "Wait until the camera preview appears."
      );
      return;
    }

    const canvas = document.createElement("canvas");

    const scale = Math.min(
      1,
      1600 / video.videoWidth
    );

    canvas.width = Math.max(
      1,
      Math.round(video.videoWidth * scale)
    );

    canvas.height = Math.max(
      1,
      Math.round(video.videoHeight * scale)
    );

    const context = canvas.getContext("2d");

    if (!context) {
      setCameraError("Could not capture the frame.");
      return;
    }

    context.drawImage(
      video,
      0,
      0,
      canvas.width,
      canvas.height
    );

    // Stop the camera immediately after drawing
    // the captured frame onto the canvas.
    stopCamera();

    canvas.toBlob(
      (blob) => {
        if (!blob || !mountedRef.current) return;

        replacePreview(
          URL.createObjectURL(blob)
        );

        setCameraError("");
      },
      "image/jpeg",
      0.88
    );
  };

  /* ==========================================
     UPLOAD PHOTO
  ========================================== */

  const handleUpload = (
    event: ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];

    if (!file) return;

    const allowedTypes = [
      "image/png",
      "image/jpeg",
      "image/webp",
    ];

    if (
      !allowedTypes.includes(file.type) ||
      file.size > 10 * 1024 * 1024
    ) {
      setCameraError(
        "Use a PNG, JPG or WebP image under 10 MB."
      );

      event.target.value = "";
      return;
    }

    stopCamera();
    setCameraError("");

    replacePreview(
      URL.createObjectURL(file)
    );

    event.target.value = "";
  };

  /* ==========================================
     MATHEMATICAL KEYBOARD
  ========================================== */

  const insertKey = (key: MathKey) => {
    const field = mathfieldRef.current;

    if (!field) return;

    field.focus();

    if (key.backspace) {
      field.executeCommand("deleteBackward");
    } else {
      field.insert(key.latex, {
        insertionMode: "replaceSelection",
      });
    }

    setLatex(field.value);

    window.mathVirtualKeyboard?.hide();
  };

  const changeLatex = (value: string) => {
    setLatex(value);

    if (mathfieldRef.current) {
      mathfieldRef.current.value = value;
    }
  };

  /* ==========================================
     SAVE / CANCEL
  ========================================== */

  const dismiss = () => {
    stopCamera();
    window.mathVirtualKeyboard?.hide();
    onClose();
  };

  const save = () => {
    const value = latex.trim();

    if (!value) return;

    stopCamera();
    window.mathVirtualKeyboard?.hide();

    onSave(value);
  };

  /* ==========================================
     ACTIVE KEYBOARD
  ========================================== */

  const keys =
    keyTab === "numbers"
      ? numberKeys
      : keyTab === "functions"
        ? functionKeys
        : keyTab === "letters"
          ? letterKeys
          : greekKeys;

  const formattedPreview = katex.renderToString(
    latex ||
      String.raw`\text{Enter an equation}`,
    {
      displayMode: true,
      throwOnError: false,
      trust: false,
    }
  );

  /* ==========================================
     JSX
  ========================================== */

  return (
    <div className="equation-popup-backdrop">
      <section
        className="equation-popup mathai-v45-popup"
        role="dialog"
        aria-modal="true"
        aria-label="MathAI equation editor"
      >

        {/* =================================
            HEADER
        ================================= */}

        <header className="equation-popup-header">
          <div className="equation-popup-brand">
            <span className="equation-popup-icon">
              <Sigma size={17} />
            </span>

            <strong>Equation</strong>
          </div>

          <div className="equation-popup-modes">
            {([
              ["keyboard", "Keyboard"],
              ["latex", "LaTeX"],
              ["handwrite", "Handwrite"],
            ] as const).map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={
                  mode === value ? "selected" : ""
                }
                onClick={() => changeMode(value)}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="equation-popup-actions">
            <button
              type="button"
              className="equation-popup-cancel"
              onClick={dismiss}
            >
              Cancel
            </button>

            <button
              type="button"
              className="equation-popup-save"
              disabled={!latex.trim()}
              onClick={save}
            >
              {isEditing
                ? "Save changes"
                : "Insert equation"}{" "}
              ↵
            </button>

            <button
              type="button"
              className="equation-popup-close"
              onClick={dismiss}
              aria-label="Close"
            >
              <X size={17} />
            </button>
          </div>
        </header>

        {/* =================================
            BODY
        ================================= */}

        <div className="equation-popup-body">

          {/* MATHLIVE FIELD */}

          <div
            ref={fieldHostRef}
            className={
              mode === "keyboard"
                ? "math-field-container"
                : "math-field-container hidden"
            }
          />

          {/* =================================
              LATEX MODE
          ================================= */}

          {mode === "latex" && (
            <>
              <textarea
                className="equation-latex-input"
                value={latex}
                onChange={(event) =>
                  changeLatex(event.target.value)
                }
                spellCheck={false}
                placeholder="Enter LaTeX here..."
              />

              <div className="mathai-latex-preview">
                <span>Formatted preview</span>

                <div
                  dangerouslySetInnerHTML={{
                    __html: formattedPreview,
                  }}
                />
              </div>
            </>
          )}

          {/* =================================
              KEYBOARD MODE
          ================================= */}

          {mode === "keyboard" && (
            <>
              <div className="equation-popup-meta">
                <span>
                  LaTeX: {latex || "No expression"}
                </span>

                <span>
                  Tip: ^ for power, / for fraction
                </span>
              </div>

              <nav className="equation-key-tabs">
                {[
                  ["numbers", "123"],
                  ["functions", "ƒ∑"],
                  ["letters", "abc"],
                  ["greek", "αβγ"],
                ].map(([value, label]) => (
                  <button
                    type="button"
                    key={value}
                    className={
                      keyTab === value ? "selected" : ""
                    }
                    onClick={() => setKeyTab(value)}
                  >
                    {label}
                  </button>
                ))}
              </nav>

              <div className="equation-shortcuts">
                {shortcuts.map((key) => (
                  <button
                    type="button"
                    key={key.label}
                    onPointerDown={(event) =>
                      event.preventDefault()
                    }
                    onClick={() => insertKey(key)}
                  >
                    {key.label}
                  </button>
                ))}
              </div>

              <div className="equation-key-grid">
                {keys.map((key, index) => (
                  <button
                    type="button"
                    key={`${key.label}-${index}`}
                    onPointerDown={(event) =>
                      event.preventDefault()
                    }
                    onClick={() => insertKey(key)}
                    className={
                      ["÷", "×", "−", "=", "+"].includes(
                        key.label
                      )
                        ? "operator-key"
                        : ""
                    }
                  >
                    {key.label}
                  </button>
                ))}
              </div>
            </>
          )}

          {/* =================================
              HANDWRITE MODE
          ================================= */}

          {mode === "handwrite" && (
            <div className="mathai-scan-section">

              {/* INPUT METHODS */}

              <div className="mathai-input-methods">
                <button
                  type="button"
                  className={
                    source === "upload" ? "active" : ""
                  }
                  onClick={() =>
                    changeSource("upload")
                  }
                >
                  <ImageUp size={17} />
                  Import photo
                </button>

                <button
                  type="button"
                  className={
                    source === "camera" ? "active" : ""
                  }
                  onClick={() =>
                    changeSource("camera")
                  }
                >
                  <Camera size={17} />
                  Live scan
                </button>

                <button
                  type="button"
                  className={
                    source === "draw" ? "active" : ""
                  }
                  onClick={() =>
                    changeSource("draw")
                  }
                >
                  <PencilLine size={17} />
                  Draw by hand
                </button>
              </div>

              {/* FILE INPUT */}

              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                hidden
                onChange={handleUpload}
              />

              {/* =================================
                  IMPORT PHOTO
              ================================= */}

              {source === "upload" && (
                <div className="mathai-capture-area light">
                  {previewUrl ? (
                    <img
                      src={previewUrl}
                      alt="Uploaded equation"
                      className="mathai-scan-image"
                    />
                  ) : (
                    <>
                      <Upload size={32} />

                      <strong>
                        Import a picture of your equation
                      </strong>

                      <span>
                        PNG, JPG or WebP — up to 10 MB
                      </span>
                    </>
                  )}

                  <div className="mathai-camera-actions">
                    <button
                      type="button"
                      onClick={() =>
                        fileInputRef.current?.click()
                      }
                    >
                      {previewUrl
                        ? "Change photo"
                        : "Choose photo"}
                    </button>

                    {previewUrl && (
                      <button
                        type="button"
                        className="mathai-delete-photo"
                        onClick={deletePhoto}
                      >
                        <Trash2 size={16} />
                        Delete photo
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* =================================
                  LIVE CAMERA — STABLE VERSION
              ================================= */}

              {source === "camera" && (
                <div className="mathai-capture-area dark">

                  {/* The video NEVER disappears
                      while this camera tab is open. */}

                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="mathai-camera-video"
                    style={{
                      display: cameraActive
                        ? "block"
                        : "none",
                    }}
                  />

                  {/* CAPTURED PHOTO */}

                  {!cameraActive && previewUrl && (
                    <img
                      src={previewUrl}
                      alt="Captured equation"
                      className="mathai-scan-image"
                    />
                  )}

                  {/* CAMERA OFF */}

                  {!cameraActive && !previewUrl && (
                    <>
                      <ScanLine size={32} />

                      <strong>
                        Ready to scan an equation
                      </strong>

                      <span>
                        Your camera activates only
                        after permission
                      </span>
                    </>
                  )}

                  {/* CONNECTING MESSAGE */}

                  {cameraActive && !videoReady && (
                    <span>
                      Connecting camera preview...
                    </span>
                  )}

                  {/* CAMERA ACTIONS */}

                  <div className="mathai-camera-actions">
                    <button
                      type="button"
                      disabled={
                        cameraLoading ||
                        (cameraActive && !videoReady)
                      }
                      onClick={
                        cameraActive
                          ? capturePhoto
                          : startCamera
                      }
                    >
                      <Camera size={16} />

                      {cameraLoading
                        ? "Opening camera..."
                        : cameraActive
                          ? videoReady
                            ? "Capture equation"
                            : "Connecting..."
                          : previewUrl
                            ? "Retake photo"
                            : "Start camera"}
                    </button>

                    {previewUrl && !cameraActive && (
                      <button
                        type="button"
                        className="mathai-delete-photo"
                        onClick={deletePhoto}
                      >
                        <Trash2 size={16} />
                        Delete photo
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* =================================
                  HANDWRITING CANVAS
              ================================= */}

              {source === "draw" && (
                <HandwriteCanvas
                  onChange={setHasDrawing}
                />
              )}

              {/* CAMERA ERRORS */}

              {cameraError && (
                <p
                  role="alert"
                  className="mathai-scan-error"
                >
                  {cameraError}
                </p>
              )}

              {/* =================================
                  EQUATION CORRECTION
              ================================= */}

              <div className="mathai-recognition">
                <div className="mathai-recognition-heading">
                  <strong>Equation correction</strong>

                  <span>Editable</span>
                </div>

                <p>
                  Automatic recognition is not
                  connected yet. Enter or correct
                  the equation below.
                </p>

                <textarea
                  className="mathai-recognized-input"
                  value={latex}
                  onChange={(event) =>
                    changeLatex(event.target.value)
                  }
                  placeholder="For example: x^2-5x+6=0"
                  spellCheck={false}
                />

                <div className="mathai-equation-preview">
                  <div
                    dangerouslySetInnerHTML={{
                      __html: formattedPreview,
                    }}
                  />
                </div>

                {source === "draw" && hasDrawing && (
                  <small>
                    Handwriting captured locally.
                    Recognition will be connected
                    in a later milestone.
                  </small>
                )}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
