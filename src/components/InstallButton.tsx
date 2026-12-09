import { useSyncExternalStore } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  getInstallState,
  promptInstall,
  subscribeInstallState,
} from "@/lib/install-prompt";

/**
 * Install button. It shows only when the browser offers an install prompt,
 * and it disappears after the app is installed.
 */
export function InstallButton({ className }: { className?: string }) {
  const state = useSyncExternalStore(
    subscribeInstallState,
    getInstallState,
  );

  if (!state.canInstall) return null;

  return (
    <Button
      variant="ghost"
      size="sm"
      className={className}
      onClick={() => {
        void promptInstall();
      }}
    >
      <Download className="size-4" />
      Install
    </Button>
  );
}
