import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { requireMembership } from "./workspaces";

// Advanced theming: a palette (accent / background / ink) and a handful of
// placement choices that apply to the display's information screens. Stored
// once per workspace; deleting the row restores the stock KasaneLIVE look.

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

export type DisplayTheme = {
  accent: string;
  background: string;
  ink: string;
  headerAlign: "left" | "center";
  clock: "header" | "footer" | "hidden";
  footer: boolean;
  board: boolean;
  weatherSide: "left" | "right";
  clockAlign: "left" | "center";
  weatherAlign: "left" | "center";
};

/** The stock look, mirrored by the studio form before a theme is saved. */
export const DEFAULT_THEME: DisplayTheme = {
  accent: "#c8334f",
  background: "#ffffff",
  ink: "#171717",
  headerAlign: "left",
  clock: "header",
  footer: true,
  board: false,
  weatherSide: "left",
  clockAlign: "left",
  weatherAlign: "left",
};

async function requireAuth(ctx: QueryCtx | MutationCtx) {
  const userId = await getAuthUserId(ctx);
  if (userId === null) throw new Error("Not signed in");
  return userId;
}

function normalizeColour(value: string, label: string): string {
  const colour = value.trim();
  if (!HEX_RE.test(colour))
    throw new Error(`${label} must be a hex colour like #c8334f.`);
  return colour.toLowerCase();
}

function themeDoc(ctx: QueryCtx | MutationCtx, workspaceId: Id<"workspaces">) {
  return ctx.db
    .query("displayThemes")
    .withIndex("by_workspace", (q) => q.eq("workspaceId", workspaceId))
    .first();
}

function toTheme(doc: {
  accent: string;
  background: string;
  ink: string;
  headerAlign: "left" | "center";
  clock: "header" | "footer" | "hidden";
  footer: boolean;
  board: boolean;
  weatherSide: "left" | "right";
  clockAlign?: "left" | "center";
  weatherAlign?: "left" | "center";
}): DisplayTheme {
  return {
    accent: doc.accent,
    background: doc.background,
    ink: doc.ink,
    headerAlign: doc.headerAlign,
    clock: doc.clock,
    footer: doc.footer,
    board: doc.board,
    weatherSide: doc.weatherSide,
    clockAlign: doc.clockAlign ?? "left",
    weatherAlign: doc.weatherAlign ?? "left",
  };
}

/** Studio: the workspace's saved theme, or null while it uses the stock look. */
export const getTheme = query({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args): Promise<DisplayTheme | null> => {
    const userId = await requireAuth(ctx);
    await requireMembership(ctx, userId, args.workspaceId);
    const doc = await themeDoc(ctx, args.workspaceId);
    return doc ? toTheme(doc) : null;
  },
});

/** Studio: save the palette and placement choices (creates on first save). */
export const saveTheme = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    accent: v.string(),
    background: v.string(),
    ink: v.string(),
    headerAlign: v.union(v.literal("left"), v.literal("center")),
    clock: v.union(
      v.literal("header"),
      v.literal("footer"),
      v.literal("hidden"),
    ),
    footer: v.boolean(),
    board: v.boolean(),
    weatherSide: v.union(v.literal("left"), v.literal("right")),
    clockAlign: v.union(v.literal("left"), v.literal("center")),
    weatherAlign: v.union(v.literal("left"), v.literal("center")),
  },
  handler: async (ctx, args) => {
    const userId = await requireAuth(ctx);
    await requireMembership(ctx, userId, args.workspaceId);
    const patch = {
      accent: normalizeColour(args.accent, "Accent"),
      background: normalizeColour(args.background, "Background"),
      ink: normalizeColour(args.ink, "Text colour"),
      headerAlign: args.headerAlign,
      clock: args.clock,
      footer: args.footer,
      board: args.board,
      weatherSide: args.weatherSide,
      clockAlign: args.clockAlign,
      weatherAlign: args.weatherAlign,
      updatedAt: Date.now(),
    };
    const existing = await themeDoc(ctx, args.workspaceId);
    if (existing) {
      await ctx.db.patch(existing._id, patch);
      return existing._id;
    }
    return await ctx.db.insert("displayThemes", {
      workspaceId: args.workspaceId,
      ...patch,
    });
  },
});

/** Studio: drop back to the stock look. */
export const resetTheme = mutation({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args) => {
    const userId = await requireAuth(ctx);
    await requireMembership(ctx, userId, args.workspaceId);
    const existing = await themeDoc(ctx, args.workspaceId);
    if (existing) await ctx.db.delete(existing._id);
  },
});

/** Public: what a paired display paints itself with. Null = stock look. */
export const getThemeForDisplay = query({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args): Promise<DisplayTheme | null> => {
    const doc = await themeDoc(ctx, args.workspaceId);
    return doc ? toTheme(doc) : null;
  },
});
