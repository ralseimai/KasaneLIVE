// Install prompt: Chrome fires `beforeinstallprompt` once the app can be
// installed. The event must be kept and used later, so capture it here at
// module load, before React renders, and hold it for the Install button.

export type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export type InstallPromptState = {
  /** True when the browser gave a prompt we can still show. */
  canInstall: boolean;
  /** True when the app already runs as an installed app. */
  installed: boolean;
};

function detectStandalone(): boolean {
  if (typeof window === "undefined") return false;
  if (window.matchMedia("(display-mode: standalone)").matches) return true;
  // iOS Safari uses its own flag instead of the display-mode query.
  return (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

let deferredPrompt: InstallPromptEvent | null = null;
let installed = detectStandalone();
let snapshot: InstallPromptState = { canInstall: false, installed };
const subscribers = new Set<() => void>();

function refresh() {
  const next: InstallPromptState = {
    canInstall: deferredPrompt !== null && !installed,
    installed,
  };
  if (next.canInstall === snapshot.canInstall && next.installed === snapshot.installed) {
    return;
  }
  snapshot = next;
  subscribers.forEach((notify) => notify());
}

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    // Keep the event: the browser's own banner is replaced by our button.
    event.preventDefault();
    deferredPrompt = event as InstallPromptEvent;
    refresh();
  });

  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    installed = true;
    refresh();
  });

  // Covers a launch from the installed app, or an install done in another tab.
  // Older Safari has no addEventListener on this query object.
  window
    .matchMedia("(display-mode: standalone)")
    .addEventListener?.("change", () => {
      installed = detectStandalone();
      refresh();
    });
}

export function getInstallState(): InstallPromptState {
  return snapshot;
}

export function subscribeInstallState(notify: () => void): () => void {
  subscribers.add(notify);
  return () => {
    subscribers.delete(notify);
  };
}

/** Show the browser's install dialog. The prompt works only one time. */
export async function promptInstall(): Promise<
  "accepted" | "dismissed" | "unavailable"
> {
  const event = deferredPrompt;
  if (!event) return "unavailable";

  // Use it up now: a prompt event cannot be shown again.
  deferredPrompt = null;
  refresh();

  try {
    await event.prompt();
    const { outcome } = await event.userChoice;
    if (outcome === "accepted") {
      installed = true;
      refresh();
    }
    return outcome;
  } catch (error) {
    console.warn("[PWA] Install prompt failed:", error);
    return "unavailable";
  }
}
