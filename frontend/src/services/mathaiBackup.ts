import { getSnapshot, loadSnapshot, type Editor, type TLPageId, type TLEditorSnapshot } from "tldraw";
import type { NotebookLibrary } from "./notebookLibrary";

export const MATHAI_BACKUP_FORMAT = "mathai-notebook-backup";
export const MATHAI_BACKUP_VERSION = 1;
export const MAX_BACKUP_BYTES = 30 * 1024 * 1024;

export type MathAIBackup = {
  format: typeof MATHAI_BACKUP_FORMAT;
  version: typeof MATHAI_BACKUP_VERSION;
  exportedAt: string;
  library: NotebookLibrary;
  snapshot: TLEditorSnapshot;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function verifyLibrary(value: unknown): asserts value is NotebookLibrary {
  if (!isRecord(value) || !Array.isArray(value.folders) || !Array.isArray(value.pages)) {
    throw new Error("Backup folder/page structure is invalid.");
  }
  const folderIds = new Set<string>();
  for (const folder of value.folders) {
    if (!isRecord(folder) || typeof folder.id !== "string" || !folder.id ||
      typeof folder.name !== "string" || typeof folder.trashed !== "boolean" ||
      folderIds.has(folder.id)) throw new Error("Backup contains an invalid or duplicate folder.");
    folderIds.add(folder.id);
  }
  const pageIds = new Set<string>();
  for (const page of value.pages) {
    if (!isRecord(page) || typeof page.id !== "string" || !page.id.startsWith("page:") ||
      typeof page.folderId !== "string" || !folderIds.has(page.folderId) ||
      typeof page.trashed !== "boolean" || pageIds.has(page.id)) {
      throw new Error("Backup contains an invalid page or folder reference.");
    }
    pageIds.add(page.id);
  }
}

export function validateBackup(value: unknown): MathAIBackup {
  if (!isRecord(value) || value.format !== MATHAI_BACKUP_FORMAT || value.version !== MATHAI_BACKUP_VERSION) {
    throw new Error("This is not a supported MathAI V1 backup.");
  }
  verifyLibrary(value.library);
  const snapshot = value.snapshot;
  if (!isRecord(snapshot) || !isRecord(snapshot.document) || !isRecord(snapshot.document.store) ||
      !isRecord(snapshot.document.schema)) {
    throw new Error("Backup does not contain a valid tldraw document snapshot.");
  }
  const pageIds = new Set(
    Object.values(snapshot.document.store)
      .filter((record) => isRecord(record) && record.typeName === "page" && typeof record.id === "string")
      .map((record) => (record as Record<string, unknown>).id as string)
  );
  if (!pageIds.size) throw new Error("Backup has no notebook pages.");
  for (const page of value.library.pages) {
    if (!pageIds.has(page.id)) throw new Error("Folder organization references a missing notebook page.");
  }
  const visibleFolderIds = new Set(value.library.folders.filter((folder) => !folder.trashed).map((folder) => folder.id));
  const visiblePages = value.library.pages.filter((page) => !page.trashed && visibleFolderIds.has(page.folderId));
  if (!visiblePages.length) throw new Error("Backup has no accessible notebook page.");
  return value as MathAIBackup;
}

export function createBackup(editor: Editor, library: NotebookLibrary): MathAIBackup {
  return {
    format: MATHAI_BACKUP_FORMAT,
    version: MATHAI_BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    library: structuredClone(library),
    snapshot: getSnapshot(editor.store),
  };
}

export function downloadBackup(backup: MathAIBackup): void {
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `MathAI-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function readBackupFile(file: File): Promise<MathAIBackup> {
  if (file.size > MAX_BACKUP_BYTES) throw new Error("This backup exceeds the 30 MB import limit.");
  if (!file.name.toLowerCase().endsWith(".json")) throw new Error("Select a MathAI JSON backup file.");
  try {
    return validateBackup(JSON.parse(await file.text()));
  } catch (error) {
    if (error instanceof SyntaxError) throw new Error("This file is not valid JSON.");
    throw error;
  }
}

export function restoreBackupDocument(editor: Editor, backup: MathAIBackup): TLPageId[] {
  // tldraw validates and migrates the document schema as it loads.
  loadSnapshot(editor.store, backup.snapshot);
  return editor.getPages().map((page) => page.id);
}
