import { useSyncExternalStore } from "react";

// Which workspace each page of the app is working with, in one place.
//  - The studio tracks the workspace the operator switched to (active).
//  - A paired display screen tracks the workspace it was paired with (paired).
// Values persist in localStorage; changes notify subscribers so components
// (e.g. BrandFonts) can re-query without polling.

const ACTIVE_KEY = "kasanelive.workspace.active";
const PAIRED_KEY = "kasanelive.workspace.paired";
const EVENT = "kasanelive.workspace.change";

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* storage unavailable — session-only fallback */
  }
  window.dispatchEvent(new Event(EVENT));
}

export function getActiveWorkspaceId(): string | null {
  return read(ACTIVE_KEY);
}

export function setActiveWorkspaceId(id: string | null) {
  if (read(ACTIVE_KEY) === id) return;
  write(ACTIVE_KEY, id);
}

export function getPairedWorkspaceId(): string | null {
  return read(PAIRED_KEY);
}

export function setPairedWorkspaceId(id: string | null) {
  if (read(PAIRED_KEY) === id) return;
  write(PAIRED_KEY, id);
}

function subscribe(cb: () => void): () => void {
  const local = () => cb();
  const external = (e: StorageEvent) => {
    if (e.key === ACTIVE_KEY || e.key === PAIRED_KEY) cb();
  };
  window.addEventListener(EVENT, local);
  window.addEventListener("storage", external);
  return () => {
    window.removeEventListener(EVENT, local);
    window.removeEventListener("storage", external);
  };
}

/** Studio's currently selected workspace (reactive). */
export function useActiveWorkspaceId(): string | null {
  return useSyncExternalStore(subscribe, getActiveWorkspaceId, () => null);
}

/** A display screen's paired workspace (reactive). */
export function usePairedWorkspaceId(): string | null {
  return useSyncExternalStore(subscribe, getPairedWorkspaceId, () => null);
}
