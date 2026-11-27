
import type { TLPageId } from "tldraw";

export const LIBRARY_STORAGE_KEY = "mathai-library-v1";

export type LibraryFolder = {
  id: string;
  name: string;
  trashed: boolean;
};

export type LibraryPage = {
  id: TLPageId;
  folderId: string;
  trashed: boolean;
};

export type NotebookLibrary = {
  folders: LibraryFolder[];
  pages: LibraryPage[];
};

export function makeLibraryId(): string {
  return crypto.randomUUID();
}

export function loadNotebookLibrary(): NotebookLibrary {
  try {
    const raw = localStorage.getItem(LIBRARY_STORAGE_KEY);

    if (!raw) {
      return {
        folders: [],
        pages: [],
      };
    }

    const parsed: unknown = JSON.parse(raw);

    if (
      typeof parsed !== "object" ||
      parsed === null ||
      !("folders" in parsed) ||
      !("pages" in parsed)
    ) {
      throw new Error("Invalid library structure");
    }

    const library = parsed as NotebookLibrary;

    if (
      !Array.isArray(library.folders) ||
      !Array.isArray(library.pages)
    ) {
      throw new Error("Invalid library data");
    }

    return library;
  } catch (error) {
    console.error("Could not load MathAI library:", error);

    return {
      folders: [],
      pages: [],
    };
  }
}

export function saveNotebookLibrary(
  library: NotebookLibrary
): void {
  try {
    localStorage.setItem(
      LIBRARY_STORAGE_KEY,
      JSON.stringify(library)
    );
  } catch (error) {
    console.error("Could not save MathAI library:", error);
  }
}

export function reconcileNotebookLibrary(
  saved: NotebookLibrary,
  tldrawPageIds: TLPageId[]
): NotebookLibrary {
  const folders = saved.folders.map((folder) => ({
    ...folder,
  }));

  const pages = saved.pages.map((page) => ({
    ...page,
  }));

  // If this is an older MathAI notebook, it may already
  // have tldraw pages without any folder organization.
  // Put these existing pages in a default folder.
  let defaultFolder = folders.find(
    (folder) =>
      folder.name === "My Notes" &&
      !folder.trashed
  );

  if (!defaultFolder && folders.length === 0) {
    defaultFolder = {
      id: makeLibraryId(),
      name: "My Notes",
      trashed: false,
    };

    folders.push(defaultFolder);
  }

  for (const pageId of tldrawPageIds) {
    const exists = pages.some((page) => page.id === pageId);

    if (exists) continue;

    if (!defaultFolder) {
      defaultFolder = {
        id: makeLibraryId(),
        name: "My Notes",
        trashed: false,
      };

      folders.push(defaultFolder);
    }

    pages.push({
      id: pageId,
      folderId: defaultFolder.id,
      trashed: false,
    });
  }

  // Preserve pages that are in Trash as long as their
  // tldraw pages still exist.
  const realPageIds = new Set(tldrawPageIds);

  return {
    folders,
    pages: pages.filter((page) => realPageIds.has(page.id)),
  };
}

export function getVisiblePageIds(
  library: NotebookLibrary
): TLPageId[] {
  const activeFolderIds = new Set(
    library.folders
      .filter((folder) => !folder.trashed)
      .map((folder) => folder.id)
  );

  return library.pages
    .filter(
      (page) =>
        !page.trashed &&
        activeFolderIds.has(page.folderId)
    )
    .map((page) => page.id);
}
