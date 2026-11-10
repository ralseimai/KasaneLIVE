import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { defaults as settingsDefaults } from "./settings";
import { requireMembership } from "./workspaces";

async function requireAuth(ctx: MutationCtx | QueryCtx) {
  const userId = await getAuthUserId(ctx);
  if (userId === null) throw new Error("Not signed in");
  return userId;
}

const FONT_MIME_TO_FORMAT: Record<string, string> = {
  "font/woff2": "woff2",
  "font/woff": "woff",
  "font/ttf": "truetype",
  "font/ttf-application": "truetype",
  "font/otf": "opentype",
  "font/opentype": "opentype",
  "application/font-woff": "woff",
  "application/font-woff2": "woff2",
  "application/x-font-ttf": "truetype",
  "application/x-font-otf": "opentype",
};

const ALLOWED_MIME_TYPES = Object.keys(FONT_MIME_TO_FORMAT);

async function getWorkspaceSettings(ctx: QueryCtx | MutationCtx, workspaceId: Id<"workspaces">) {
  return await ctx.db
    .query("displaySettings")
    .withIndex("by_workspace", (q) => q.eq("workspaceId", workspaceId))
    .first();
}

/** Short-lived upload URL for direct browser → Convex font uploads. */
export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    await requireAuth(ctx);
    return await ctx.storage.generateUploadUrl();
  },
});

/** Store metadata for a font file that has just been uploaded to storage. */
export const createFont = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    storageId: v.id("_storage"),
    name: v.string(),
    mimeType: v.string(),
    sizeBytes: v.number(),
  },
  handler: async (ctx, args) => {
    const userId = await requireAuth(ctx);
    await requireMembership(ctx, userId, args.workspaceId);
    const format = FONT_MIME_TO_FORMAT[args.mimeType];
    if (!format)
      throw new Error(
        "Unsupported font type — use .woff2, .woff, .ttf or .otf files.",
      );
    const family =
      args.name
        .trim()
        .slice(0, 40)
        // CSS family names cannot contain quotes/braces (injection guard).
        .replace(/[^A-Za-z0-9 _-]/g, "")
        .replace(/\s+/g, " ") || "Custom Font";
    return await ctx.db.insert("fonts", {
      name: args.name.trim().slice(0, 60) || "Untitled font",
      family,
      storageId: args.storageId,
      format,
      sizeBytes: args.sizeBytes,
      workspaceId: args.workspaceId,
      createdAt: Date.now(),
    });
  },
});

/** All uploaded fonts for the admin console (with file URLs and roles). */
export const listFonts = query({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args) => {
    const userId = await requireAuth(ctx);
    await requireMembership(ctx, userId, args.workspaceId);
    const settings = await getWorkspaceSettings(ctx, args.workspaceId);
    const fonts = await ctx.db
      .query("fonts")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", args.workspaceId))
      .order("desc")
      .collect();
    return await Promise.all(
      fonts.map(async (f) => ({
        ...f,
        url: await ctx.storage.getUrl(f.storageId),
        role:
          settings?.displayFontId === f._id
            ? ("display" as const)
            : settings?.bodyFontId === f._id
              ? ("body" as const)
              : null,
      })),
    );
  },
});

/** Public: fonts referenced by a workspace's screen settings, for @font-face injection. */
export const getActiveFonts = query({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args) => {
    const settings = await getWorkspaceSettings(ctx, args.workspaceId);
    const ids = [settings?.displayFontId, settings?.bodyFontId];
    const result: {
      role: "display" | "body";
      id: string;
      family: string;
      url: string;
      format: string;
    }[] = [];
    for (const role of ["display", "body"] as const) {
      const id = role === "display" ? ids[0] : ids[1];
      if (!id) continue;
      const font = await ctx.db.get(id);
      if (!font) continue;
      const url = await ctx.storage.getUrl(font.storageId);
      if (url)
        result.push({
          id: font._id,
          role,
          family: font.family,
          url,
          format: font.format,
        });
    }
    return result;
  },
});

/** Assign (or clear with null) a font for the display or body role. */
export const setFontRole = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    role: v.union(v.literal("display"), v.literal("body")),
    fontId: v.union(v.id("fonts"), v.null()),
  },
  handler: async (ctx, args) => {
    const userId = await requireAuth(ctx);
    await requireMembership(ctx, userId, args.workspaceId);
    if (args.fontId !== null) {
      const font = await ctx.db.get(args.fontId);
      if (!font) throw new Error("That font no longer exists.");
      if (font.workspaceId !== args.workspaceId)
        throw new Error("That font belongs to another workspace.");
    }
    const settings = await getWorkspaceSettings(ctx, args.workspaceId);
    const patch =
      args.role === "display"
        ? { displayFontId: args.fontId ?? undefined }
        : { bodyFontId: args.fontId ?? undefined };
    if (settings) {
      await ctx.db.patch(settings._id, patch);
      return await ctx.db.get(settings._id);
    }
    return await ctx.db.insert("displaySettings", {
      ...settingsDefaults(),
      ...patch,
      workspaceId: args.workspaceId,
    });
  },
});

/** Delete a font; clears its role assignment on settings if present. */
export const deleteFont = mutation({
  args: { id: v.id("fonts") },
  handler: async (ctx, args) => {
    const userId = await requireAuth(ctx);
    const font = await ctx.db.get(args.id);
    if (!font) return;
    if (font.workspaceId)
      await requireMembership(ctx, userId, font.workspaceId);
    if (font.workspaceId) {
      const settings = await getWorkspaceSettings(ctx, font.workspaceId);
      if (settings) {
        const clear: { displayFontId?: typeof args.id; bodyFontId?: typeof args.id } = {};
        if (settings.displayFontId === args.id) clear.displayFontId = undefined;
        if (settings.bodyFontId === args.id) clear.bodyFontId = undefined;
        if (Object.keys(clear).length > 0) await ctx.db.patch(settings._id, clear);
      }
    }
    await ctx.storage.delete(font.storageId);
    await ctx.db.delete(args.id);
  },
});

export const FONT_ACCEPT_ATTR = ALLOWED_MIME_TYPES.join(",");
