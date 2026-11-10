import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { api } from "./_generated/api";
import { mutation, query } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import type { DisplayTheme } from "./themes";
import { requireMembership } from "./workspaces";

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

/** Clamp a time-of-day to whole minutes (0–1439 from local midnight). */
function normalizeTime(mins: number | undefined): number | undefined {
  if (mins === undefined) return undefined;
  if (!Number.isFinite(mins)) throw new Error("Times must be valid.");
  return Math.min(1439, Math.max(0, Math.round(mins)));
}

/**
 * Validate an optional date window. Returns the normalized pair:
 * start filled from end (and vice versa), start < end enforced, and
 * undefined for both when neither is given (= always play). Only the
 * calendar day of each timestamp matters — see src/lib/schedule.ts.
 */
function normalizeSchedule(
  start: number | undefined,
  end: number | undefined,
): { scheduleStart?: number; scheduleEnd?: number } {
  if (start === undefined && end === undefined) return {};
  const anyNaN = [start, end].some((v) => v !== undefined && !Number.isFinite(v));
  if (anyNaN) throw new Error("Schedule dates must be valid timestamps.");
  const s = start ?? end ?? 0;
  const e = end ?? start ?? 0;
  return s < e
    ? { scheduleStart: s, scheduleEnd: e }
    : { scheduleStart: e, scheduleEnd: s };
}

async function requireAuth(ctx: QueryCtx | MutationCtx) {
  const userId = await getAuthUserId(ctx);
  if (userId === null) throw new Error("Not signed in");
  return userId;
}

/** Loads an ad and gates the caller on its workspace membership. */
async function requireAdAccess(
  ctx: MutationCtx,
  id: Id<"ads">,
): Promise<Doc<"ads">> {
  const userId = await requireAuth(ctx);
  const ad = await ctx.db.get(id);
  if (!ad) throw new Error("That advertisement no longer exists.");
  if (ad.workspaceId) await requireMembership(ctx, userId, ad.workspaceId);
  return ad;
}

/** Short-lived upload URL for direct browser → Convex file uploads. */
export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    await requireAuth(ctx);
    return await ctx.storage.generateUploadUrl();
  },
});

/** Store metadata for an image that has just been uploaded to storage. */
export const createAd = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    storageId: v.id("_storage"),
    title: v.string(),
    mimeType: v.string(),
    sizeBytes: v.number(),
    durationSec: v.optional(v.number()),
    scheduleStart: v.optional(v.number()),
    scheduleEnd: v.optional(v.number()),
    timeStart: v.optional(v.number()),
    timeEnd: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const userId = await requireAuth(ctx);
    await requireMembership(ctx, userId, args.workspaceId);
    const settings = await ctx.db
      .query("displaySettings")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", args.workspaceId))
      .first();
    const durationSec = clamp(
      Math.round(args.durationSec ?? settings?.defaultAdDurationSec ?? 15),
      3,
      3600,
    );
    const schedule = {
      ...normalizeSchedule(args.scheduleStart, args.scheduleEnd),
      timeStart: normalizeTime(args.timeStart),
      timeEnd: normalizeTime(args.timeEnd),
    };
    const last = await ctx.db
      .query("ads")
      .withIndex("by_workspace_sort", (q) =>
        q.eq("workspaceId", args.workspaceId),
      )
      .order("desc")
      .first();
    return await ctx.db.insert("ads", {
      title: args.title.trim().slice(0, 80) || "Untitled",
      storageId: args.storageId,
      mimeType: args.mimeType,
      sizeBytes: args.sizeBytes,
      durationSec,
      sortOrder: (last?.sortOrder ?? 0) + 1,
      active: true,
      workspaceId: args.workspaceId,
      createdAt: Date.now(),
      ...schedule,
    });
  },
});

/** All advertisements (including inactive) for the admin console. */
export const listAds = query({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args) => {
    const userId = await requireAuth(ctx);
    await requireMembership(ctx, userId, args.workspaceId);
    const ads = await ctx.db
      .query("ads")
      .withIndex("by_workspace_sort", (q) => q.eq("workspaceId", args.workspaceId))
      .collect();
    return await Promise.all(
      ads.map(async (ad) => ({
        ...ad,
        url: await ctx.storage.getUrl(ad.storageId),
      })),
    );
  },
});

type DisplayNotice = {
  id: string;
  title: string;
  body: string;
  durationSec: number;
};

type DisplayData = {
  workspaceName: string | null;
  ads: {
    id: string;
    title: string;
    url: string;
    durationSec: number;
    scheduleStart: number | null;
    scheduleEnd: number | null;
    timeStart: number | null;
    timeEnd: number | null;
  }[];
  notices: DisplayNotice[];
  // KasaneLIVE Advent, when this workspace has the calendar switched on.
  advent: {
    title: string;
    accent: string;
    revealMode: "auto" | "all";
    doors: {
      day: number;
      title: string;
      message: string;
      imageUrl: string | null;
    }[];
  } | null;
  // Advanced theming — palette + info-screen placement, or null for stock.
  theme: DisplayTheme | null;
  settings: {
    screenLabel: string;
    stationCrs: string;
    weatherLabel: string;
    infoSlideDurationSec: number;
    infoSlideKind: "weather" | "clock" | "countdown";
    countdownDate: number | null;
    countdownLabel: string;
  } | null;
};

/**
 * Public feed used by the display screen: active ads, notices + config for
 * one workspace (identified by the pairing flow — the display itself is not
 * signed in). Schedule windows are delivered raw — the display evaluates
 * them against its own local clock (time-of-day rules are timezone-sensitive),
 * so the server does no schedule filtering here. Returns empty data for an
 * unknown workspace instead of throwing.
 */
export const getDisplayData = query({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args): Promise<DisplayData> => {
    const workspace = await ctx.db.get(args.workspaceId);
    const empty: DisplayData = {
      workspaceName: null,
      ads: [],
      notices: [],
      advent: null,
      theme: null,
      settings: null,
    };
    if (!workspace) return empty;
    const settings = await ctx.db
      .query("displaySettings")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", args.workspaceId))
      .first();
    const all = await ctx.db
      .query("ads")
      .withIndex("by_workspace_sort", (q) => q.eq("workspaceId", args.workspaceId))
      .collect();
    const ads: DisplayData["ads"] = [];
    for (const ad of all.filter((a) => a.active)) {
      const url = await ctx.storage.getUrl(ad.storageId);
      if (url)
        ads.push({
          id: ad._id,
          title: ad.title,
          url,
          durationSec: ad.durationSec,
          scheduleStart: ad.scheduleStart ?? null,
          scheduleEnd: ad.scheduleEnd ?? null,
          timeStart: ad.timeStart ?? null,
          timeEnd: ad.timeEnd ?? null,
        });
    }
    const notices = await ctx.runQuery(api.notices.getActiveNotices, {
      workspaceId: args.workspaceId,
    });
    const advent = await ctx.runQuery(api.advent.getAdvent, {
      workspaceId: args.workspaceId,
    });
    const theme = await ctx.runQuery(api.themes.getThemeForDisplay, {
      workspaceId: args.workspaceId,
    });
    return {
      workspaceName: workspace.name,
      ads,
      notices,
      advent,
      theme,
      settings: settings
        ? {
            screenLabel: settings.screenLabel,
            stationCrs: settings.stationCrs,
            weatherLabel: settings.weatherLabel,
            infoSlideDurationSec: settings.infoSlideDurationSec,
            infoSlideKind: settings.infoSlideKind ?? "weather",
            countdownDate: settings.countdownDate ?? null,
            countdownLabel: settings.countdownLabel ?? "Countdown",
          }
        : null,
    };
  },
});

export const updateAd = mutation({
  args: {
    id: v.id("ads"),
    title: v.optional(v.string()),
    durationSec: v.optional(v.number()),
    active: v.optional(v.boolean()),
    scheduleStart: v.optional(v.number()),
    scheduleEnd: v.optional(v.number()),
    timeStart: v.optional(v.number()),
    timeEnd: v.optional(v.number()),
    clearSchedule: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const ad = await requireAdAccess(ctx, args.id);
    const { id, clearSchedule, ...rest } = args;
    const patch: {
      title?: string;
      durationSec?: number;
      active?: boolean;
      scheduleStart?: number;
      scheduleEnd?: number;
      timeStart?: number;
      timeEnd?: number;
    } = {};
    if (rest.title !== undefined)
      patch.title = rest.title.trim().slice(0, 80) || "Untitled";
    if (rest.durationSec !== undefined)
      patch.durationSec = clamp(Math.round(rest.durationSec), 3, 3600);
    if (rest.active !== undefined) patch.active = rest.active;
    if (clearSchedule) {
      patch.scheduleStart = undefined;
      patch.scheduleEnd = undefined;
      patch.timeStart = undefined;
      patch.timeEnd = undefined;
    } else {
      Object.assign(
        patch,
        normalizeSchedule(
          rest.scheduleStart ?? ad.scheduleStart,
          rest.scheduleEnd ?? ad.scheduleEnd,
        ),
      );
      if (rest.timeStart !== undefined)
        patch.timeStart = normalizeTime(rest.timeStart);
      if (rest.timeEnd !== undefined)
        patch.timeEnd = normalizeTime(rest.timeEnd);
    }
    if (Object.keys(patch).length > 0) await ctx.db.patch(id, patch);
  },
});

export const deleteAd = mutation({
  args: { id: v.id("ads") },
  handler: async (ctx, args) => {
    const ad = await requireAdAccess(ctx, args.id);
    await ctx.storage.delete(ad.storageId);
    await ctx.db.delete(args.id);
  },
});

/** Swap an advertisement with its neighbour in the rotation order. */
export const moveAd = mutation({
  args: {
    id: v.id("ads"),
    direction: v.union(v.literal("up"), v.literal("down")),
  },
  handler: async (ctx, args) => {
    const ad = await requireAdAccess(ctx, args.id);
    if (!ad.workspaceId) return;
    const all = await ctx.db
      .query("ads")
      .withIndex("by_workspace_sort", (q) =>
        q.eq("workspaceId", ad.workspaceId!),
      )
      .collect();
    const idx = all.findIndex((a) => a._id === args.id);
    if (idx === -1) return;
    const swapWith = args.direction === "up" ? idx - 1 : idx + 1;
    if (swapWith < 0 || swapWith >= all.length) return;
    const a = all[idx];
    const b = all[swapWith];
    await ctx.db.patch(a._id, { sortOrder: b.sortOrder });
    await ctx.db.patch(b._id, { sortOrder: a.sortOrder });
  },
});
