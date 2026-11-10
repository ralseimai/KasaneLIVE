import { useQuery } from "convex/react";
import { useMemo } from "react";
import { useLocation } from "react-router";
import { api } from "@/convex/_generated/api";
import type { FunctionReturnType } from "convex/server";
import type { Id } from "@/convex/_generated/dataModel";
import { useActiveWorkspaceId, usePairedWorkspaceId } from "@/lib/workspace";

type ActiveFonts = FunctionReturnType<typeof api.fonts.getActiveFonts>;

/** One @font-face rule for an uploaded font (shared with the studio preview). */
export function faceRule(family: string, url: string, format: string): string {
  return [
    `@font-face {`,
    `  font-family: "${family}";`,
    `  src: url("${url}") format("${format}");`,
    `  font-weight: 100 900;`,
    `  font-style: normal;`,
    `  font-display: swap;`,
    `}`,
  ].join("\n");
}

function buildCss(fonts: ActiveFonts): string {
  const rules: string[] = [];
  const display = fonts.find((f) => f.role === "display");
  const body = fonts.find((f) => f.role === "body");
  for (const font of fonts) {
    rules.push(faceRule(font.family, font.url, font.format));
  }
  if (display) {
    rules.push(
      `:root { --font-display: "${display.family}", "Archivo", ui-sans-serif, system-ui, sans-serif; }`,
    );
  }
  if (body) {
    rules.push(
      `:root { --font-sans: "${body.family}", "Inter", ui-sans-serif, system-ui, sans-serif; }`,
    );
  }
  return rules.join("\n");
}

/**
 * Registers uploaded brand fonts (when assigned in the studio) and points the
 * --font-display / --font-sans variables at them. Falls back to Archivo/Inter.
 */
export function BrandFonts() {
  // The display screen uses its paired workspace; the studio uses whichever
  // workspace is selected; public pages fall back to the default typefaces.
  const { pathname } = useLocation();
  const active = useActiveWorkspaceId();
  const paired = usePairedWorkspaceId();
  const workspaceId = pathname.startsWith("/display") ? paired : active;
  const fonts = useQuery(
    api.fonts.getActiveFonts,
    workspaceId
      ? { workspaceId: workspaceId as Id<"workspaces"> }
      : "skip",
  );
  const css = useMemo(
    () => (fonts && fonts.length > 0 ? buildCss(fonts) : null),
    [fonts],
  );
  if (!css) return null;
  return <style>{css}</style>;
}
