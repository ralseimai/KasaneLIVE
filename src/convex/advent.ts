import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { requireMembership } from "./workspaces";

// KasaneLIVE Advent: a 24-door calendar per workspace. The studio fills the
// doors; a paired display opens them by its own local date (or all at once in
// preview mode) and shows the calendar as a slide in the rotation.

export const DOOR_COUNT = 24;
const DEFAULT_TITLE = "KasaneLIVE Advent";
const DEFAULT_ACCENT = "#f97316"; // the studio's signal colour
const TITLE_MAX = 80;
const DOOR_TITLE_MAX = 60;
const MESSAGE_MAX = 600;
const ACCENT_RE = /^#[0-9a-fA-F]{6}$/;

async function requireAuth(ctx: QueryCtx | MutationCtx) {
  const userId = await getAuthUserId(ctx);
  if (userId === null) throw new Error("Not signed in");
  return userId;
}

function normalizeAccent(value: string): string {
  const accent = value.trim();
  if (!ACCENT_RE.test(accent)) throw new Error("Accent must be a hex colour like #f97316.");
  return accent.toLowerCase();
}

function normalizeDoor(day: number): number {
  const n = Math.round(day);
  if (!Number.isFinite(n) || n < 1 || n > DOOR_COUNT)
    throw new Error(`Door must be between 1 and ${DOOR_COUNT}.`);
  return n;
}

function calendarFor(ctx: QueryCtx | MutationCtx, workspaceId: Id<"workspaces">) {
  return ctx.db
    .query("adventCalendars")
    .withIndex("by_workspace", (q) => q.eq("workspaceId", workspaceId))
    .first();
}

function doorRow(
  ctx: QueryCtx | MutationCtx,
  workspaceId: Id<"workspaces">,
  day: number,
) {
  return ctx.db
    .query("adventDoors")
    .withIndex("by_workspace_day", (q) =>
      q.eq("workspaceId", workspaceId).eq("day", day),
    )
    .first();
}

/** Short-lived upload URL for a door picture (studio only). */
export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    await requireAuth(ctx);
    return await ctx.storage.generateUploadUrl();
  },
});

/** Studio: the workspace's calendar, or null before it is first opened. */
export const getCalendar = query({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args) => {
    const userId = await requireAuth(ctx);
    await requireMembership(ctx, userId, args.workspaceId);
    return await calendarFor(ctx, args.workspaceId);
  },
});

/** Studio: create the calendar with defaults on first visit. Safe to repeat. */
export const ensureCalendar = mutation({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args) => {
    const userId = await requireAuth(ctx);
    await requireMembership(ctx, userId, args.workspaceId);
    const existing = await calendarFor(ctx, args.workspaceId);
    if (existing) return existing._id;
    return await ctx.db.insert("adventCalendars", {
      workspaceId: args.workspaceId,
      enabled: false,
      title: DEFAULT_TITLE,
      accent: DEFAULT_ACCENT,
      revealMode: "auto",
      updatedAt: Date.now(),
    });
  },
});

/** Studio: save the calendar's name, accent, preview mode and on/off state. */
export const saveCalendar = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    enabled: v.boolean(),
    title: v.string(),
    accent: v.string(),
    revealMode: v.union(v.literal("auto"), v.literal("all")),
  },
  handler: async (ctx, args) => {
    const userId = await requireAuth(ctx);
    await requireMembership(ctx, userId, args.workspaceId);
    const title = args.title.trim().slice(0, TITLE_MAX) || DEFAULT_TITLE;
    const accent = normalizeAccent(args.accent);
    const existing = await calendarFor(ctx, args.workspaceId);
    if (existing) {
      await ctx.db.patch(existing._id, {
        enabled: args.enabled,
        title,
        accent,
        revealMode: args.revealMode,
        updatedAt: Date.now(),
      });
      return existing._id;
    }
    return await ctx.db.insert("adventCalendars", {
      workspaceId: args.workspaceId,
      enabled: args.enabled,
      title,
      accent,
      revealMode: args.revealMode,
      updatedAt: Date.now(),
    });
  },
});

/** Studio: every door, painted with its picture (if any). */
export const listDoors = query({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args) => {
    const userId = await requireAuth(ctx);
    await requireMembership(ctx, userId, args.workspaceId);
    const doors = await ctx.db
      .query("adventDoors")
      .withIndex("by_workspace_day", (q) => q.eq("workspaceId", args.workspaceId))
      .collect();
    return await Promise.all(
      doors.map(async (door) => ({
        ...door,
        imageUrl: door.storageId ? await ctx.storage.getUrl(door.storageId) : null,
      })),
    );
  },
});

/** Studio: create or update one door (upsert by day). */
export const saveDoor = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    day: v.number(),
    title: v.string(),
    message: v.string(),
    storageId: v.optional(v.id("_storage")),
    mimeType: v.optional(v.string()),
    clearImage: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const userId = await requireAuth(ctx);
    await requireMembership(ctx, userId, args.workspaceId);
    const day = normalizeDoor(args.day);
    const title = args.title.trim().slice(0, DOOR_TITLE_MAX);
    const message = args.message.trim().slice(0, MESSAGE_MAX);
    if (!title && !message && !args.storageId && !args.clearImage)
      throw new Error("Give the door a title, a message or a picture.");

    const existing = await doorRow(ctx, args.workspaceId, day);
    const patch = {
      title,
      message,
      updatedAt: Date.now(),
    };

    if (existing) {
      const next: Record<string, unknown> = { ...patch };
      if (args.clearImage) {
        if (existing.storageId) await ctx.storage.delete(existing.storageId);
        next.storageId = undefined;
        next.mimeType = undefined;
      } else if (args.storageId) {
        if (existing.storageId) await ctx.storage.delete(existing.storageId);
        next.storageId = args.storageId;
        next.mimeType = args.mimeType;
      }
      await ctx.db.patch(existing._id, next);
      return existing._id;
    }

    return await ctx.db.insert("adventDoors", {
      workspaceId: args.workspaceId,
      day,
      ...patch,
      storageId: args.clearImage ? undefined : args.storageId,
      mimeType: args.clearImage ? undefined : args.mimeType,
    });
  },
});

/** Studio: clear a door (and its picture). */
export const deleteDoor = mutation({
  args: { workspaceId: v.id("workspaces"), day: v.number() },
  handler: async (ctx, args) => {
    const userId = await requireAuth(ctx);
    await requireMembership(ctx, userId, args.workspaceId);
    const door = await doorRow(ctx, args.workspaceId, normalizeDoor(args.day));
    if (!door) return;
    if (door.storageId) await ctx.storage.delete(door.storageId);
    await ctx.db.delete(door._id);
  },
});

export type AdventFeed = {
  title: string;
  accent: string;
  revealMode: "auto" | "all";
  doors: {
    day: number;
    title: string;
    message: string;
    imageUrl: string | null;
  }[];
};

/**
 * Public: the display's view of the calendar. Null when the calendar is off
 * (or the workspace has none), so a screen simply skips the slide.
 */
export const getAdvent = query({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args): Promise<AdventFeed | null> => {
    const calendar = await calendarFor(ctx, args.workspaceId);
    if (!calendar || !calendar.enabled) return null;
    const rows = await ctx.db
      .query("adventDoors")
      .withIndex("by_workspace_day", (q) => q.eq("workspaceId", args.workspaceId))
      .collect();
    const doors: AdventFeed["doors"] = [];
    for (const door of rows.sort((a, b) => a.day - b.day)) {
      doors.push({
        day: door.day,
        title: door.title,
        message: door.message,
        imageUrl: door.storageId ? await ctx.storage.getUrl(door.storageId) : null,
      });
    }
    return {
      title: calendar.title,
      accent: calendar.accent,
      revealMode: calendar.revealMode,
      doors,
    };
  },
});
