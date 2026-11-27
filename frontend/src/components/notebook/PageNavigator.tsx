
import { useState } from "react";
import type { TLPageId } from "tldraw";

import {
  Folder,
  FolderOpen,
  FolderPlus,
  FileText,
  Plus,
  Ellipsis,
  Pencil,
  FolderInput,
  Trash2,
  RotateCcw,
  ChevronDown,
  ChevronRight,
  ArrowLeft,
} from "lucide-react";

import type {
  NotebookLibrary,
} from "../../services/notebookLibrary";

type PageInfo = {
  id: TLPageId;
  name: string;
};

type Props = {
  library: NotebookLibrary;
  pages: PageInfo[];
  currentPageId: TLPageId | null;

  onCreateFolder: (name: string) => void;
  onRenameFolder: (id: string) => void;
  onTrashFolder: (id: string) => void;
  onRestoreFolder: (id: string) => void;
  onPermanentlyDeleteFolder: (id: string) => void;

  onCreatePage: (folderId: string) => void;
  onRenamePage: (id: TLPageId) => void;
  onMovePage: (
    pageId: TLPageId,
    folderId: string
  ) => void;
  onTrashPage: (id: TLPageId) => void;
  onRestorePage: (id: TLPageId) => void;
  onPermanentlyDeletePage: (id: TLPageId) => void;
  onSelectPage: (id: TLPageId) => void;
};

export default function PageNavigator({
  library,
  pages,
  currentPageId,
  onCreateFolder,
  onRenameFolder,
  onTrashFolder,
  onRestoreFolder,
  onPermanentlyDeleteFolder,
  onCreatePage,
  onRenamePage,
  onMovePage,
  onTrashPage,
  onRestorePage,
  onPermanentlyDeletePage,
  onSelectPage,
}: Props) {
  const [creatingFolder, setCreatingFolder] =
    useState(false);

  const [folderName, setFolderName] =
    useState("");

  const [collapsedFolders, setCollapsedFolders] =
    useState<string[]>([]);

  const [openMenu, setOpenMenu] =
    useState<string | null>(null);

  const [movingPage, setMovingPage] =
    useState<TLPageId | null>(null);

  const [trashOpen, setTrashOpen] =
    useState(false);

  const activeFolders = library.folders.filter(
    (folder) => !folder.trashed
  );

  const deletedFolders = library.folders.filter(
    (folder) => folder.trashed
  );
  
  const individuallyDeletedPages =
    library.pages.filter((page) => page.trashed);

  const getPageName = (id: TLPageId): string =>
    pages.find((page) => page.id === id)?.name ??
    "Untitled page";

  const toggleFolder = (id: string) => {
    setCollapsedFolders((previous) =>
      previous.includes(id)
        ? previous.filter((item) => item !== id)
        : [...previous, id]
    );

    setOpenMenu(null);
    setMovingPage(null);
  };

  const submitFolder = () => {
    const name = folderName.trim();
    if (!name) return;

    onCreateFolder(name);
    setFolderName("");
    setCreatingFolder(false);
  };

  const toggleMenu = (id: string) => {
    setOpenMenu((previous) =>
      previous === id ? null : id
    );

    setMovingPage(null);
  };

  const closeMenus = () => {
    setOpenMenu(null);
    setMovingPage(null);
  };

  /* =====================================
     JSX
  ===================================== */

  return (
    <aside className="page-navigator mathai-library-sidebar">
      {/* HEADER */}

      <div className="library-heading">
        <div>
          <strong>My Library</strong>
          <small>Organize your studies</small>
        </div>

        <button
          type="button"
          className="library-icon-button"
          title="Create folder"
          aria-label="Create folder"
          onClick={() => {
            setCreatingFolder(true);
            setTrashOpen(false);
          }}
        >
          <FolderPlus size={19} />
        </button>
      </div>

      {/* CREATE FOLDER */}

      {creatingFolder && (
        <div className="library-create-form">
          <input
            autoFocus
            value={folderName}
            placeholder="Folder name"
            maxLength={70}
            onChange={(event) =>
              setFolderName(event.target.value)
            }
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                submitFolder();
              }

              if (event.key === "Escape") {
                setCreatingFolder(false);
                setFolderName("");
              }
            }}
          />

          <div className="library-create-actions">
            <button
              type="button"
              onClick={submitFolder}
              disabled={!folderName.trim()}
            >
              Create
            </button>

            <button
              type="button"
              onClick={() => {
                setCreatingFolder(false);
                setFolderName("");
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* FOLDER LIST OR TRASH */}

      <div className="library-scroll-area">
        {!trashOpen ? (
          <>
            {activeFolders.length === 0 && (
              <p className="library-empty">
                Create a folder to organize your pages.
              </p>
            )}

            {activeFolders.map((folder) => {
              const isCollapsed =
                collapsedFolders.includes(folder.id);

              const folderPages =
                library.pages.filter(
                  (page) =>
                    page.folderId === folder.id &&
                    !page.trashed
                );

              return (
                <div
                  className="library-folder"
                  key={folder.id}
                >
                  {/* FOLDER HEADER */}

                  <div className="library-folder-header">
                    <button
                      type="button"
                      className="library-folder-toggle"
                      onClick={() =>
                        toggleFolder(folder.id)
                      }
                      title={folder.name}
                    >
                      {isCollapsed ? (
                        <ChevronRight size={14} />
                      ) : (
                        <ChevronDown size={14} />
                      )}

                      {isCollapsed ? (
                        <Folder size={17} />
                      ) : (
                        <FolderOpen size={17} />
                      )}

                      <span>{folder.name}</span>
                    </button>

                    <button
                      type="button"
                      className="library-more-button"
                      aria-label={`Options for ${folder.name}`}
                      onClick={() =>
                        toggleMenu(`folder:${folder.id}`)
                      }
                    >
                      <Ellipsis size={18} />
                    </button>
                  </div>

                  {/* FOLDER MENU */}

                  {openMenu ===
                    `folder:${folder.id}` && (
                    <div className="library-action-menu">
                      <button
                        type="button"
                        onClick={() => {
                          onCreatePage(folder.id);
                          closeMenus();
                        }}
                      >
                        <Plus size={14} />
                        New page
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onRenameFolder(folder.id);
                          closeMenus();
                        }}
                      >
                        <Pencil size={14} />
                        Rename folder
                      </button>

                      <button
                        type="button"
                        className="danger"
                        onClick={() => {
                          onTrashFolder(folder.id);
                          closeMenus();
                        }}
                      >
                        <Trash2 size={14} />
                        Move to Trash
                      </button>
                    </div>
                  )}

                  {/* PAGES INSIDE FOLDER */}

                  {!isCollapsed && (
                    <div className="library-folder-content">
                      {folderPages.map((page) => (
                        <div
                          key={page.id}
                          className="library-page-group"
                        >
                          <div
                            className={
                              page.id === currentPageId
                                ? "library-page-row selected"
                                : "library-page-row"
                            }
                          >
                            <button
                              type="button"
                              className="library-page-open"
                              onClick={() => {
                                onSelectPage(page.id);
                                closeMenus();
                              }}
                            >
                              <FileText size={15} />

                              <span>
                                {getPageName(page.id)}
                              </span>
                            </button>

                            <button
                              type="button"
                              className="library-more-button"
                              title="Page options"
                              aria-label={`Options for ${getPageName(page.id)}`}
                              onClick={() =>
                                toggleMenu(`page:${page.id}`)
                              }
                            >
                              <Ellipsis size={16} />
                            </button>
                          </div>

                          {/* PAGE MENU */}

                          {openMenu ===
                            `page:${page.id}` && (
                            <div className="library-action-menu">
                              <button
                                type="button"
                                onClick={() => {
                                  onRenamePage(page.id);
                                  closeMenus();
                                }}
                              >
                                <Pencil size={14} />
                                Rename page
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  setMovingPage(page.id)
                                }
                              >
                                <FolderInput size={14} />
                                Move to folder
                              </button>

                              <button
                                type="button"
                                className="danger"
                                onClick={() => {
                                  onTrashPage(page.id);
                                  closeMenus();
                                }}
                              >
                                <Trash2 size={14} />
                                Move to Trash
                              </button>

                              {/* DESTINATION FOLDERS */}

                              {movingPage === page.id && (
                                <div className="library-move-list">
                                  {activeFolders
                                    .filter(
                                      (item) =>
                                        item.id !== folder.id
                                    )
                                    .map((destination) => (
                                      <button
                                        type="button"
                                        key={destination.id}
                                        onClick={() => {
                                          onMovePage(
                                            page.id,
                                            destination.id
                                          );
                                          closeMenus();
                                        }}
                                      >
                                        <Folder size={13} />
                                        {destination.name}
                                      </button>
                                    ))}

                                  {activeFolders.length <= 1 && (
                                    <small>
                                      Create another folder first.
                                    </small>
                                  )}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      ))}

                      <button
                        type="button"
                        className="library-add-page"
                        onClick={() =>
                          onCreatePage(folder.id)
                        }
                      >
                        <Plus size={14} />
                        New page
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </>
        ) : (
          /* =====================================
             TRASH — V4.5.4
          ===================================== */

          <div className="library-trash-content">
            <button
              type="button"
              className="library-back"
              onClick={() =>
                setTrashOpen(false)
              }
            >
              <ArrowLeft size={15} />
              Back to Library
            </button>

            <h3>Trash</h3>

            <p>
              Restore items or permanently delete
              them from your notebook.
            </p>

            {/* DELETED FOLDERS */}

            {deletedFolders.map((folder) => {
              const folderPageCount =
                library.pages.filter(
                  (page) =>
                    page.folderId === folder.id
                ).length;

              return (
                <div
                  className="library-trash-item"
                  key={folder.id}
                >
                  <Folder size={16} />

                  <span
                    title={`${folder.name} — ${folderPageCount} pages`}
                  >
                    {folder.name}
                  </span>

                  <button
                    type="button"
                    title="Restore folder"
                    aria-label={`Restore ${folder.name}`}
                    onClick={() =>
                      onRestoreFolder(folder.id)
                    }
                  >
                    <RotateCcw size={16} />
                  </button>

                  <button
                    type="button"
                    title="Permanently delete folder"
                    aria-label={`Permanently delete ${folder.name}`}
                    style={{
                      color: "#c53030",
                      background: "#fff0f0",
                    }}
                    onClick={() =>
                      onPermanentlyDeleteFolder(
                        folder.id
                      )
                    }
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              );
            })}

            {/* DELETED PAGES
                Exclude pages whose entire parent
                folder is already in Trash.
                Deleting the parent deletes them too.
            */}

            {individuallyDeletedPages.map((page) => {
              const parentFolder =
                library.folders.find(
                  (folder) =>
                    folder.id === page.folderId
                );

              if (parentFolder?.trashed) {
                return null;
              }

              return (
                <div
                  className="library-trash-item"
                  key={page.id}
                >
                  <FileText size={16} />

                  <span title={getPageName(page.id)}>
                    {getPageName(page.id)}
                  </span>

                  <button
                    type="button"
                    title="Restore page"
                    aria-label={`Restore ${getPageName(page.id)}`}
                    onClick={() =>
                      onRestorePage(page.id)
                    }
                  >
                    <RotateCcw size={16} />
                  </button>

                  <button
                    type="button"
                    title="Permanently delete page"
                    aria-label={`Permanently delete ${getPageName(page.id)}`}
                    style={{
                      color: "#c53030",
                      background: "#fff0f0",
                    }}
                    onClick={() =>
                      onPermanentlyDeletePage(
                        page.id
                      )
                    }
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              );
            })}

            {/* EMPTY TRASH */}

            {deletedFolders.length === 0 &&
              individuallyDeletedPages.length === 0 && (
                <p className="library-empty">
                  Trash is empty.
                </p>
              )}
          </div>
        )}
      </div>

      {/* FOOTER */}

      <div className="library-footer">
        <button
          type="button"
          className={
            trashOpen
              ? "library-trash-button selected"
              : "library-trash-button"
          }
          onClick={() => {
            setTrashOpen((previous) => !previous);
            closeMenus();
          }}
        >
          <Trash2 size={16} />
          Trash

          <span>
            {deletedFolders.length +
              individuallyDeletedPages.filter(
                (page) =>
                  !library.folders.find(
                    (folder) =>
                      folder.id === page.folderId
                  )?.trashed
              ).length}
          </span>
        </button>
      </div>
    </aside>
  );
}
