import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { requireMembership } from "./workspaces";

const TITLE_MAX = 60;
const BODY_MAX = 600;

function clampDuration(n: number) {
  return Math.min(3600, Math.max(3, Math.round(n)));
}

async function requireAuth(ctx: QueryCtx | MutationCtx) {
  const userId = await getAuthUserId(ctx);
  if (userId === null) throw new Error("Not signed in");
  return userId;
}

/** Verifies the notice's workspace membership before mutating it. */
async function requireNoticeAccess(
  ctx: MutationCtx,
  id: Id<"notices">,
): Promise<Doc<"notices">> {
  const userId = await requireAuth(ctx);
  const notice = await ctx.db.get(id);
  if (!notice) throw new Error("That notice no longer exists.");
  if (notice.workspaceId)
    await requireMembership(ctx, userId, notice.workspaceId);
  return notice;
}

export const createNotice = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    title: v.string(),
    body: v.string(),
    durationSec: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const userId = await requireAuth(ctx);
    await requireMembership(ctx, userId, args.workspaceId);
    const settings = await ctx.db
      .query("displaySettings")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", args.workspaceId))
      .first();
    const last = await ctx.db
      .query("notices")
      .withIndex("by_workspace_sort", (q) =>
        q.eq("workspaceId", args.workspaceId),
      )
      .order("desc")
      .first();
    return await ctx.db.insert("notices", {
      title: args.title.trim().slice(0, TITLE_MAX) || "Notice",
      body: args.body.trim().slice(0, BODY_MAX),
      durationSec: clampDuration(
        args.durationSec ?? settings?.defaultAdDurationSec ?? 15,
      ),
      sortOrder: (last?.sortOrder ?? 0) + 1,
      active: true,
      workspaceId: args.workspaceId,
      createdAt: Date.now(),
    });
  },
});

export const updateNotice = mutation({
  args: {
    id: v.id("notices"),
    title: v.optional(v.string()),
    body: v.optional(v.string()),
    durationSec: v.optional(v.number()),
    active: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    await requireNoticeAccess(ctx, args.id);
    const { id, ...rest } = args;
    const patch: {
      title?: string;
      body?: string;
      durationSec?: number;
      active?: boolean;
    } = {};
    if (rest.title !== undefined)
      patch.title = rest.title.trim().slice(0, TITLE_MAX) || "Notice";
    if (rest.body !== undefined)
      patch.body = rest.body.trim().slice(0, BODY_MAX);
    if (rest.durationSec !== undefined)
      patch.durationSec = clampDuration(rest.durationSec);
    if (rest.active !== undefined) patch.active = rest.active;
    if (Object.keys(patch).length > 0) await ctx.db.patch(id, patch);
  },
});

export const deleteNotice = mutation({
  args: { id: v.id("notices") },
  handler: async (ctx, args) => {
    await requireNoticeAccess(ctx, args.id);
    await ctx.db.delete(args.id);
  },
});

export const moveNotice = mutation({
  args: {
    id: v.id("notices"),
    direction: v.union(v.literal("up"), v.literal("down")),
  },
  handler: async (ctx, args) => {
    const notice = await requireNoticeAccess(ctx, args.id);
    const all = await ctx.db
      .query("notices")
      .withIndex("by_workspace_sort", (q) =>
        q.eq("workspaceId", notice.workspaceId!),
      )
      .collect();
    const idx = all.findIndex((n) => n._id === args.id);
    if (idx === -1) return;
    const swapWith = args.direction === "up" ? idx - 1 : idx + 1;
    if (swapWith < 0 || swapWith >= all.length) return;
    const a = all[idx];
    const b = all[swapWith];
    await ctx.db.patch(a._id, { sortOrder: b.sortOrder });
    await ctx.db.patch(b._id, { sortOrder: a.sortOrder });
  },
});

/** Public feed used by the display screen: active notices in order. */
export const getActiveNotices = query({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args) => {
    const all = await ctx.db
      .query("notices")
      .withIndex("by_workspace_sort", (q) =>
        q.eq("workspaceId", args.workspaceId),
      )
      .collect();
    return all
      .filter((n) => n.active)
      .map((n) => ({
        id: n._id,
        title: n.title,
        body: n.body,
        durationSec: n.durationSec ?? 15, // legacy rows predate the field
      }));
  },
});

/** Admin feed: all notices (including hidden) for the studio. */
export const listForAdmin = query({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args) => {
    const userId = await requireAuth(ctx);
    await requireMembership(ctx, userId, args.workspaceId);
    const all = await ctx.db
      .query("notices")
      .withIndex("by_workspace_sort", (q) =>
        q.eq("workspaceId", args.workspaceId),
      )
      .collect();
    // Normalize legacy rows (created before durations existed).
    return all.map((n) => ({
      ...n,
      durationSec: n.durationSec ?? 15,
    }));
  },
});
