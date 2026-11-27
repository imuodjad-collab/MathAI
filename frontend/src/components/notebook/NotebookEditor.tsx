
import {
  useMemo,
  useRef,
} from "react";

import {
  Tldraw,
  track,
  useEditor,
  DefaultContextMenu,
  DefaultContextMenuContent,
  TldrawUiMenuGroup,
  TldrawUiMenuItem,
  type Editor,
  type TLShapeId,
  type TLComponents,
  type TLUiContextMenuProps,
} from "tldraw";

import "tldraw/tldraw.css";

import PaperPage from "./PaperPage";
import { EquationBlock } from "./EquationBlock";

/* ==========================================
   MATHAI NOTEBOOK — V4.5.6E

   Native right-click image editing

   - Works with ordinary images
   - Works with imported PDF pages
   - Keeps equations separate
   - Preserves tldraw's existing menu
   - Does not intercept pointer events
   - Does not change notebook persistence
========================================== */

const customShapeUtils = [EquationBlock];

type Props = {
  pageName: string;
  activeTool: string;
  onReady: (editor: Editor) => void;
  onEditImage: (shapeId: TLShapeId) => void;
};

export default function NotebookEditor({
  pageName,
  activeTool,
  onReady,
  onEditImage,
}: Props) {

  /* ========================================
     KEEP THE LATEST CALLBACK
  ======================================== */

  const editImageCallback = useRef(onEditImage);

  editImageCallback.current = onEditImage;

  /* ========================================
     CREATE THE NATIVE CONTEXT MENU

     track() ensures the menu responds
     whenever tldraw selection changes.
  ======================================== */

  const components = useMemo<TLComponents>(() => {

    const MathAIContextMenu = track(
      function MathAIContextMenu(
        props: TLUiContextMenuProps
      ) {
        const editor = useEditor();

        // Reactive selection:
        // track() updates this when the
        // selection changes.
        const selectedShapes =
          editor.getSelectedShapes();

        const selectedImage =
          selectedShapes.length === 1 &&
          selectedShapes[0].type === "image"
            ? selectedShapes[0]
            : null;

        /* ====================================
           OPEN IMAGE EDITOR
        ==================================== */

        const editSelectedImage = () => {
          // Always read the CURRENT selection
          // when the user chooses the action.
          //
          // This avoids relying on the old
          // right-click reference, which was
          // causing intermittent behavior.

          const currentSelection =
            editor.getSelectedShapes();

          if (
            currentSelection.length !== 1
          ) {
            return;
          }

          const imageShape =
            currentSelection[0];

          if (
            imageShape.type !== "image"
          ) {
            return;
          }

          console.log(
            "[MathAI] Opening image editor:",
            imageShape.id
          );

          editImageCallback.current(
            imageShape.id
          );
        };

        return (
          <DefaultContextMenu {...props}>

            {selectedImage && (
              <TldrawUiMenuGroup
                id="mathai-image-actions"
              >
                <TldrawUiMenuItem
                  id="mathai-edit-image"
                  label="Edit with MathAI"
                  icon="edit"
                  readonlyOk
                  onSelect={
                    editSelectedImage
                  }
                />
              </TldrawUiMenuGroup>
            )}

            {/* Preserve all existing
                tldraw context actions */}
            <DefaultContextMenuContent />

          </DefaultContextMenu>
        );
      }
    );

    return {
      ContextMenu: MathAIContextMenu,
    };

  }, []);

  /* ========================================
     RENDER NOTEBOOK
  ======================================== */

  return (
    <PaperPage
      pageName={pageName}
      handActive={
        activeTool === "hand"
      }
    >
      <Tldraw
        shapeUtils={
          customShapeUtils
        }
        persistenceKey="math-notebook-v1"
        hideUi
        components={components}
        onMount={(editor) => {

          // Maintain our existing
          // notebook camera configuration.
          editor.setCameraOptions({
            isLocked: true,
            wheelBehavior: "none",
          });

          editor.setCamera(
            {
              x: 0,
              y: 0,
              z: 1,
            },
            {
              force: true,
            }
          );
          
          editor.sideEffects.registerBeforeDeleteHandler(
      "shape",     (shape) => {
    // Only protect shapes while using the Eraser.
    // Normal Select → Delete remains available.
    if (editor.getCurrentToolId() !== "eraser") {
      return;
    }

    // Handwritten strokes can be erased.
    if (shape.type === "draw") {
      return;
    }

    // Protect equations, images, PDF pages,
    // and all other non-handwriting objects.
    return false;
  }
);


          onReady(editor);
        }}
      />
    </PaperPage>
  );
}
