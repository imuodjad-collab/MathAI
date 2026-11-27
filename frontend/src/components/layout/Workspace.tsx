
import { useEffect, useState } from "react";

import {
  createShapeId,
  getSnapshot,
  loadSnapshot,
  type Editor,
  type TLPageId,
  type TLShapeId,
} from "tldraw";

import {
  Download,
  FileDown,
  ImagePlus,
  FileUp,
} from "lucide-react";


import TopRibbon from "./TopRibbon";
import NotebookEditor from "../notebook/NotebookEditor";
import PageNavigator from "../notebook/PageNavigator";
import BackupManager from "../notebook/BackupManager";
import ExportManager from "../notebook/ExportManager";
import ImageImportDialog from "../notebook/ImageImportDialog";
import PdfImportDialog from "../notebook/PdfImportDialog";
import TutorDock from "../tutor/TutorDock";

import type { MathAIBackup } from "../../services/mathaiBackup";

import EquationDialog, {
  type EquationStartMode,
  type HandwriteSource,
} from "../notebook/EquationDialog";

import {
  EQUATION_EDIT_EVENT,
  EQUATION_TYPE,
  type EquationShape,
} from "../notebook/EquationBlock";

import {
  makeLibraryId,
  loadNotebookLibrary,
  saveNotebookLibrary,
  reconcileNotebookLibrary,
  getVisiblePageIds,
  type NotebookLibrary,
} from "../../services/notebookLibrary";

type PageInfo = {
  id: TLPageId;
  name: string;
};

type EquationDialogState = {
  shapeId: TLShapeId | null;
  latex: string;
  mode: EquationStartMode;
  source: HandwriteSource;
};

export default function Workspace() {
  const [editor, setEditor] = useState<Editor | null>(null);
  const [pages, setPages] = useState<PageInfo[]>([]);

  const [currentPageId, setCurrentPageId] =
    useState<TLPageId | null>(null);

  const [activeTool, setActiveTool] = useState("select");

  const [library, setLibrary] = useState<NotebookLibrary>(
    () => loadNotebookLibrary()
  );

  const [libraryReady, setLibraryReady] = useState(false);

  const [backupOpen, setBackupOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  const [imageImportOpen, setImageImportOpen] =
    useState(false);

  const [pdfImportOpen, setPdfImportOpen] =
    useState(false);

  const [editingImageId, setEditingImageId] =
    useState<TLShapeId | null>(null);

  const [equationDialog, setEquationDialog] =
    useState<EquationDialogState | null>(null);

  /* =====================================
     LIBRARY PERSISTENCE
  ===================================== */

  useEffect(() => {
    if (!libraryReady) return;
    saveNotebookLibrary(library);
  }, [library, libraryReady]);

  /* =====================================
     SHEET HEIGHT

     Expand the long paper when PDF pages
     or images extend beyond the first 3000px.
  ===================================== */

  const syncSheetHeight = (instance: Editor) => {
    const maxBottom = instance
      .getCurrentPageShapes()
      .reduce((maximum, shape) => {
        const bounds = instance.getShapePageBounds(shape);

        return Math.max(
          maximum,
          bounds?.maxY ?? 0
        );
      }, 0);

    const height = Math.max(
      3000,
      Math.ceil(maxBottom + 320)
    );

    window.dispatchEvent(
      new CustomEvent<number>("mathai:sheet-height", {
        detail: height,
      })
    );
  };

  useEffect(() => {
    if (!editor) return;

    let frame = 0;

    const unsubscribe = editor.store.listen(
      () => {
        cancelAnimationFrame(frame);

        frame = requestAnimationFrame(() => {
          syncSheetHeight(editor);
        });
      },
      { scope: "document" }
    );

    return () => {
      cancelAnimationFrame(frame);
      unsubscribe();
    };
  }, [editor]);

  /* =====================================
     EDITOR + PAGE SYNC
  ===================================== */

  const refreshPages = (instance: Editor) => {
    setPages(
      instance.getPages().map((page) => ({
        id: page.id,
        name: page.name,
      }))
    );

    setCurrentPageId(instance.getCurrentPageId());
    syncSheetHeight(instance);
  };

  const handleReady = (instance: Editor) => {
    const existingPages = instance.getPages();

    const reconciled = reconcileNotebookLibrary(
      loadNotebookLibrary(),
      existingPages.map((page) => page.id)
    );

    setLibrary(reconciled);
    setLibraryReady(true);

    const visibleIds = getVisiblePageIds(reconciled);
    const activeId = instance.getCurrentPageId();

    if (
      visibleIds.length > 0 &&
      !visibleIds.includes(activeId)
    ) {
      instance.setCurrentPage(visibleIds[0]);
    }

    setEditor(instance);
    setActiveTool("select");
    refreshPages(instance);
  };

  const changeTool = (tool: string) => {
    if (!editor) return;

    editor.setCurrentTool(
      tool === "hand" ? "select" : tool
    );

    setActiveTool(tool);
  };

  const selectPage = (id: TLPageId) => {
    if (!editor) return;

    if (!getVisiblePageIds(library).includes(id)) {
      return;
    }

    editor.setCurrentPage(id);
    refreshPages(editor);
  };

  /* =====================================
     FOLDER CRUD
  ===================================== */

  const createFolder = (name: string) => {
    const cleanName = name.trim();

    if (!cleanName) return;

    setLibrary((previous) => ({
      ...previous,
      folders: [
        ...previous.folders,
        {
          id: makeLibraryId(),
          name: cleanName,
          trashed: false,
        },
      ],
    }));
  };

  const renameFolder = (folderId: string) => {
    const folder = library.folders.find(
      (item) => item.id === folderId
    );

    if (!folder || folder.trashed) return;

    const name = window.prompt(
      "Rename folder:",
      folder.name
    )?.trim();

    if (!name) return;

    setLibrary((previous) => ({
      ...previous,
      folders: previous.folders.map((item) =>
        item.id === folderId
          ? { ...item, name }
          : item
      ),
    }));
  };

  const trashFolder = (folderId: string) => {
    const folder = library.folders.find(
      (item) => item.id === folderId
    );

    if (!folder || folder.trashed) return;

    const updatedLibrary: NotebookLibrary = {
      ...library,
      folders: library.folders.map((item) =>
        item.id === folderId
          ? { ...item, trashed: true }
          : item
      ),
    };

    const remaining = getVisiblePageIds(updatedLibrary);

    if (remaining.length === 0) {
      window.alert(
        "Create another page outside this folder first. " +
        "MathAI must keep at least one active page."
      );
      return;
    }

    if (
      !window.confirm(
        `Move "${folder.name}" and its pages to Trash?`
      )
    ) {
      return;
    }

    if (
      editor &&
      !remaining.includes(editor.getCurrentPageId())
    ) {
      editor.setCurrentPage(remaining[0]);
      refreshPages(editor);
    }

    setLibrary(updatedLibrary);
  };

  const restoreFolder = (folderId: string) => {
    setLibrary((previous) => ({
      ...previous,
      folders: previous.folders.map((item) =>
        item.id === folderId
          ? { ...item, trashed: false }
          : item
      ),
    }));
  };

  const permanentlyDeleteFolder = (
    folderId: string
  ) => {
    if (!editor) return;

    const folder = library.folders.find(
      (item) => item.id === folderId
    );

    if (!folder || !folder.trashed) {
      window.alert(
        "Move this folder to Trash first."
      );
      return;
    }

    const folderPageIds = library.pages
      .filter((page) => page.folderId === folderId)
      .map((page) => page.id);

    const remaining = editor
      .getPages()
      .filter(
        (page) => !folderPageIds.includes(page.id)
      );

    if (remaining.length === 0) {
      window.alert(
        "Create a page in another folder first. " +
        "MathAI must keep at least one page."
      );
      return;
    }

    if (
      !window.confirm(
        `Permanently delete "${folder.name}"?\n\n` +
        `This will delete ${folderPageIds.length} page(s), ` +
        "including their drawings and equations.\n\n" +
        "This cannot be undone."
      )
    ) {
      return;
    }

    if (
      folderPageIds.includes(editor.getCurrentPageId())
    ) {
      editor.setCurrentPage(remaining[0].id);
    }

    let encounteredError = false;

    for (const pageId of folderPageIds) {
      const exists = editor
        .getPages()
        .some((page) => page.id === pageId);

      if (!exists) continue;

      try {
        editor.deletePage(pageId);
      } catch (error) {
        console.error(
          "Could not delete folder page:",
          error
        );

        encounteredError = true;
        break;
      }
    }

    const actualPageIds = new Set(
      editor.getPages().map((page) => page.id)
    );

    const remainingFolderPages =
      folderPageIds.filter((id) =>
        actualPageIds.has(id)
      );

    setLibrary((previous) => ({
      folders:
        remainingFolderPages.length === 0
          ? previous.folders.filter(
              (item) => item.id !== folderId
            )
          : previous.folders,

      pages: previous.pages.filter(
        (page) =>
          page.folderId !== folderId ||
          actualPageIds.has(page.id)
      ),
    }));

    refreshPages(editor);

    if (
      encounteredError ||
      remainingFolderPages.length > 0
    ) {
      window.alert(
        "Some pages could not be deleted. " +
        "The remaining items are still in Trash."
      );
    }
  };

  /* =====================================
     PAGE CRUD
  ===================================== */

  const createPage = (folderId: string) => {
    if (!editor) return;

    const folder = library.folders.find(
      (item) =>
        item.id === folderId &&
        !item.trashed
    );

    if (!folder) return;

    const existingIds = new Set(
      editor.getPages().map((page) => page.id)
    );

    editor.createPage({
      name: `Page ${editor.getPages().length + 1}`,
    });

    const created = editor
      .getPages()
      .find((page) => !existingIds.has(page.id));

    if (!created) return;

    setLibrary((previous) => ({
      ...previous,
      pages: [
        ...previous.pages,
        {
          id: created.id,
          folderId,
          trashed: false,
        },
      ],
    }));

    editor.setCurrentPage(created.id);
    refreshPages(editor);
  };

  const renamePage = (pageId: TLPageId) => {
    if (!editor) return;

    const page = editor
      .getPages()
      .find((item) => item.id === pageId);

    if (!page) return;

    const name = window.prompt(
      "Rename page:",
      page.name
    )?.trim();

    if (!name) return;

    editor.updatePage({
      id: pageId,
      name,
    });

    refreshPages(editor);
  };

  const movePage = (
    pageId: TLPageId,
    destinationFolderId: string
  ) => {
    const destination = library.folders.find(
      (folder) =>
        folder.id === destinationFolderId &&
        !folder.trashed
    );

    if (!destination) return;

    setLibrary((previous) => ({
      ...previous,
      pages: previous.pages.map((page) =>
        page.id === pageId
          ? {
              ...page,
              folderId: destinationFolderId,
            }
          : page
      ),
    }));
  };

  const trashPage = (pageId: TLPageId) => {
    const updatedLibrary: NotebookLibrary = {
      ...library,
      pages: library.pages.map((page) =>
        page.id === pageId
          ? { ...page, trashed: true }
          : page
      ),
    };

    const remaining = getVisiblePageIds(updatedLibrary);

    if (remaining.length === 0) {
      window.alert(
        "Create another active page before " +
        "moving this one to Trash."
      );
      return;
    }

    const name =
      pages.find((page) => page.id === pageId)
        ?.name ?? "this page";

    if (
      !window.confirm(
        `Move "${name}" to Trash?`
      )
    ) {
      return;
    }

    if (
      editor &&
      !remaining.includes(editor.getCurrentPageId())
    ) {
      editor.setCurrentPage(remaining[0]);
      refreshPages(editor);
    }

    setLibrary(updatedLibrary);
  };

  const restorePage = (pageId: TLPageId) => {
    const entry = library.pages.find(
      (page) => page.id === pageId
    );

    if (!entry) return;

    setLibrary((previous) => ({
      folders: previous.folders.map((folder) =>
        folder.id === entry.folderId
          ? { ...folder, trashed: false }
          : folder
      ),

      pages: previous.pages.map((page) =>
        page.id === pageId
          ? { ...page, trashed: false }
          : page
      ),
    }));
  };

  const permanentlyDeletePage = (
    pageId: TLPageId
  ) => {
    if (!editor) return;

    const entry = library.pages.find(
      (page) => page.id === pageId
    );

    if (!entry) return;

    const parentFolder = library.folders.find(
      (folder) => folder.id === entry.folderId
    );

    const isInTrash =
      entry.trashed ||
      parentFolder?.trashed === true;

    if (!isInTrash) {
      window.alert(
        "Move this page to Trash first."
      );
      return;
    }

    const name =
      pages.find((page) => page.id === pageId)
        ?.name ?? "Untitled page";

    if (
      !window.confirm(
        `Permanently delete "${name}"?\n\n` +
        "All drawings and equations on this page " +
        "will be removed. This cannot be undone."
      )
    ) {
      return;
    }

    const exists = editor
      .getPages()
      .some((page) => page.id === pageId);

    if (exists) {
      if (editor.getPages().length <= 1) {
        window.alert(
          "The last tldraw page cannot be deleted."
        );
        return;
      }

      try {
        editor.deletePage(pageId);
      } catch (error) {
        console.error(
          "Permanent deletion failed:",
          error
        );
        window.alert(
          "The page could not be deleted."
        );
        return;
      }

      if (
        editor.getPages().some(
          (page) => page.id === pageId
        )
      ) {
        window.alert(
          "The page is still in tldraw. Try again."
        );
        return;
      }
    }

    setLibrary((previous) => ({
      ...previous,
      pages: previous.pages.filter(
        (page) => page.id !== pageId
      ),
    }));

    refreshPages(editor);
  };

  /* =====================================
     RESTORE COMPLETE NOTEBOOK BACKUP
  ===================================== */

  const restoreNotebookBackup = (
    backup: MathAIBackup
  ) => {
    if (!editor) return;

    const previousSnapshot = getSnapshot(
      editor.store
    );

    const previousLibrary = structuredClone(
      library
    );

    try {
      loadSnapshot(editor.store, backup.snapshot);

      const restoredPageIds = editor
        .getPages()
        .map((page) => page.id);

      const knownIds = new Set(restoredPageIds);

      const mappedIds = new Set(
        backup.library.pages.map((page) => page.id)
      );

      if (
        !restoredPageIds.length ||
        restoredPageIds.some(
          (id) => !mappedIds.has(id)
        ) ||
        backup.library.pages.some(
          (page) => !knownIds.has(page.id)
        )
      ) {
        throw new Error(
          "Backup pages and library organization do not match."
        );
      }

      const reconciled =
        reconcileNotebookLibrary(
          backup.library,
          restoredPageIds
        );

      const visible = getVisiblePageIds(
        reconciled
      );

      if (!visible.length) {
        throw new Error(
          "The restored notebook has no visible pages."
        );
      }

      if (
        !visible.includes(
          editor.getCurrentPageId()
        )
      ) {
        editor.setCurrentPage(visible[0]);
      }

      saveNotebookLibrary(reconciled);
      setLibrary(reconciled);
      refreshPages(editor);

      setEquationDialog(null);
      setEditingImageId(null);
      setImageImportOpen(false);
      setPdfImportOpen(false);
      setBackupOpen(false);

      window.alert(
        "Backup restored. Refresh the page " +
        "and check your notes."
      );
    } catch (error) {
      console.error(
        "MathAI restore failed:",
        error
      );

      try {
        loadSnapshot(
          editor.store,
          previousSnapshot
        );

        saveNotebookLibrary(
          previousLibrary
        );

        setLibrary(previousLibrary);
        refreshPages(editor);
      } catch (rollbackError) {
        console.error(
          "MathAI rollback failed:",
          rollbackError
        );

        window.alert(
          "Restore and rollback failed. " +
          "Do not refresh. Preserve your current data."
        );
        return;
      }

      window.alert(
        error instanceof Error
          ? `Restore failed: ${error.message}`
          : "Restore failed."
      );
    }
  };

  /* =====================================
     EQUATION EDITING
  ===================================== */

  useEffect(() => {
    if (!editor) return;

    const handleEquationEdit = (
      event: Event
    ) => {
      const customEvent =
        event as CustomEvent<{
          shapeId: TLShapeId;
        }>;

      const shape = editor.getShape(
        customEvent.detail.shapeId
      );

      if (
        !shape ||
        shape.type !== EQUATION_TYPE
      ) {
        return;
      }

      const equation = shape as EquationShape;

      setEquationDialog({
        shapeId: equation.id,
        latex: equation.props.latex,
        mode: "keyboard",
        source: "draw",
      });
    };

    window.addEventListener(
      EQUATION_EDIT_EVENT,
      handleEquationEdit
    );

    return () => {
      window.removeEventListener(
        EQUATION_EDIT_EVENT,
        handleEquationEdit
      );
    };
  }, [editor]);

  const openEquation = (
    mode: EquationStartMode = "keyboard",
    source: HandwriteSource = "draw"
  ) => {
    if (!editor) return;

    editor.setCurrentTool("select");
    setActiveTool("select");

    setEquationDialog({
      shapeId: null,
      latex:
        mode === "handwrite"
          ? ""
          : String.raw`x^2-5x+6=0`,
      mode,
      source,
    });
  };

  const saveEquation = (latex: string) => {
    if (!editor || !equationDialog) return;

    if (equationDialog.shapeId) {
      const shape = editor.getShape(
        equationDialog.shapeId
      );

      if (
        shape &&
        shape.type === EQUATION_TYPE
      ) {
        editor.updateShape({
          id: equationDialog.shapeId,
          type: EQUATION_TYPE,
          props: { latex },
        });
      }
    } else {
      const container =
        document.querySelector<HTMLElement>(
          ".paper-scroll"
        );

      const scrollTop =
        container?.scrollTop ?? 0;

      const id = createShapeId();

      editor.createShape({
        id,
        type: EQUATION_TYPE,
        x: 110,
        y: scrollTop + 150,
        props: {
          w: 340,
          h: 100,
          latex,
        },
      });

      editor.select(id);
    }

    setEquationDialog(null);

    editor.setCurrentTool("select");
    setActiveTool("select");
  };

  /* =====================================
     IMAGE EDITING

     The selected image ID comes directly
     from NotebookEditor's context menu.
  ===================================== */

  const openImageEditor = (
    shapeId: TLShapeId
  ) => {
    if (!editor) return;

    const shape = editor.getShape(shapeId);

    if (
      !shape ||
      shape.type !== "image"
    ) {
      return;
    }

    setEditingImageId(shapeId);
    setImageImportOpen(true);
  };

  const closeImageEditor = () => {
    setImageImportOpen(false);
    setEditingImageId(null);
  };

  /* =====================================
     RENDER
  ===================================== */

  const currentPageName =
    pages.find(
      (page) => page.id === currentPageId
    )?.name ?? "Page 1";

  const actionButtonStyle = (
    bottom: number
  ): React.CSSProperties => ({
    position: "fixed",
    left: 16,
    bottom,
    zIndex: 80,
    padding: "8px 12px",
    display: "flex",
    gap: 7,
    alignItems: "center",
    borderRadius: 8,
    background: "#eeeaff",
    border: "1px solid #d6ceff",
    color: "#4d3acb",
    fontSize: 12,
    cursor: "pointer",
  });

  return (
    <div className="mathai-workspace">
      <TopRibbon
        editor={editor}
        activeTool={activeTool}
        onToolChange={changeTool}
        onInsertEquation={() =>
          openEquation("keyboard")
        }
        onImportEquationImage={() =>
          openEquation(
            "handwrite",
            "upload"
          )
        }
      />

      <div className="workspace-body">
        <PageNavigator
          library={library}
          pages={pages}
          currentPageId={currentPageId}
          onCreateFolder={createFolder}
          onRenameFolder={renameFolder}
          onTrashFolder={trashFolder}
          onRestoreFolder={restoreFolder}
          onPermanentlyDeleteFolder={
            permanentlyDeleteFolder
          }
          onCreatePage={createPage}
          onRenamePage={renamePage}
          onMovePage={movePage}
          onTrashPage={trashPage}
          onRestorePage={restorePage}
          onPermanentlyDeletePage={
            permanentlyDeletePage
          }
          onSelectPage={selectPage}
        />

        <main className="document-workspace">
          <NotebookEditor
            pageName={currentPageName}
            activeTool={activeTool}
            onReady={handleReady}
            onEditImage={openImageEditor}
          />
        </main>

        <TutorDock messages={[]} />

        <button
          type="button"
          disabled={!editor || !libraryReady}
          title="Export or restore a MathAI backup"
          style={actionButtonStyle(70)}
          onClick={() => setBackupOpen(true)}
        >
          <Download size={15} />
          Backup / Restore
        </button>
      </div>

      <button
        type="button"
        disabled={!editor || !libraryReady}
        title="Export notebook as PDF or PNG"
        style={actionButtonStyle(116)}
        onClick={() => setExportOpen(true)}
      >
        <FileDown size={15} />
        Export PDF / PNG
      </button>

      <button
        type="button"
        disabled={!editor || !libraryReady}
        title="Import an image"
        style={actionButtonStyle(162)}
        onClick={() => {
          setEditingImageId(null);
          setImageImportOpen(true);
        }}
      >
        <ImagePlus size={15} />
        Import Image
      </button>

      <button
        type="button"
        disabled={!editor || !libraryReady}
        title="Import a PDF into one continuous sheet"
        style={actionButtonStyle(208)}
        onClick={() => setPdfImportOpen(true)}
      >
        <FileUp size={15} />
        Import PDF
      </button>

      {pdfImportOpen && editor && (
        <PdfImportDialog
          editor={editor}
          onClose={() =>
            setPdfImportOpen(false)
          }
          onComplete={() =>
            refreshPages(editor)
          }
        />
      )}

      {imageImportOpen && editor && (
        <ImageImportDialog
          editor={editor}
          editShapeId={
            editingImageId ?? undefined
          }
          onClose={closeImageEditor}
        />
      )}

      {exportOpen && editor && (
        <ExportManager
          editor={editor}
          library={library}
          onClose={() =>
            setExportOpen(false)
          }
        />
      )}

      {backupOpen && editor && (
        <BackupManager
          editor={editor}
          library={library}
          onRestore={
            restoreNotebookBackup
          }
          onClose={() =>
            setBackupOpen(false)
          }
        />
      )}

      {equationDialog && (
        <EquationDialog
          initialLatex={
            equationDialog.latex
          }
          initialMode={
            equationDialog.mode
          }
          initialSource={
            equationDialog.source
          }
          isEditing={
            equationDialog.shapeId !== null
          }
          onSave={saveEquation}
          onClose={() =>
            setEquationDialog(null)
          }
        />
      )}
    </div>
  );
}
