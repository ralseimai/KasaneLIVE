import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { requireMembership } from "./workspaces";

const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no ambiguous 0/O/1/I/L

function generatePairingCode(): string {
  let code = "";
  for (let i = 0; i < 6; i += 1) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
}

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

export function defaults() {
  return {
    screenLabel: "KasaneLIVE",
    stationCrs: "PAD",
    weatherLabel: "London",
    weatherLat: 51.5072,
    weatherLon: -0.1276,
    defaultAdDurationSec: 15,
    infoSlideDurationSec: 10,
    infoSlideKind: "weather" as const,
    countdownLabel: "Countdown" as const,
    pairingCode: generatePairingCode(),
    updatedAt: Date.now(),
  };
}

async function requireAuth(ctx: QueryCtx | MutationCtx) {
  const userId = await getAuthUserId(ctx);
  if (userId === null) throw new Error("Not signed in");
  return userId;
}

/** The one settings document belonging to a workspace (or null). */
async function getWorkspaceSettings(ctx: QueryCtx | MutationCtx, workspaceId: Id<"workspaces">) {
  return await ctx.db
    .query("displaySettings")
    .withIndex("by_workspace", (q) => q.eq("workspaceId", workspaceId))
    .first();
}

/** Full settings document for the admin console (includes pairing code). */
export const getSettings = query({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args) => {
    const userId = await requireAuth(ctx);
    await requireMembership(ctx, userId, args.workspaceId);
    return await getWorkspaceSettings(ctx, args.workspaceId);
  },
});

/** Create the workspace's settings document on first studio visit. */
export const ensureSettings = mutation({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args) => {
    const userId = await requireAuth(ctx);
    await requireMembership(ctx, userId, args.workspaceId);
    const existing = await getWorkspaceSettings(ctx, args.workspaceId);
    if (existing) return existing;
    return await ctx.db.insert("displaySettings", {
      ...defaults(),
      workspaceId: args.workspaceId,
    });
  },
});

type SettingsPatch = Partial<Doc<"displaySettings">>;

/** Partially update screen settings, creating the document if needed. */
export const updateSettings = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    screenLabel: v.optional(v.string()),
    stationCrs: v.optional(v.string()),
    weatherLabel: v.optional(v.string()),
    weatherLat: v.optional(v.number()),
    weatherLon: v.optional(v.number()),
    defaultAdDurationSec: v.optional(v.number()),
    infoSlideDurationSec: v.optional(v.number()),
    infoSlideKind: v.optional(
      v.union(v.literal("weather"), v.literal("clock"), v.literal("countdown")),
    ),
    countdownDate: v.optional(v.number()),
    countdownLabel: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await requireAuth(ctx);
    await requireMembership(ctx, userId, args.workspaceId);
    const patch: SettingsPatch = { updatedAt: Date.now() };
    if (args.screenLabel !== undefined)
      patch.screenLabel = args.screenLabel.trim().slice(0, 60) || "KasaneLIVE";
    if (args.stationCrs !== undefined) {
      const crs = args.stationCrs.trim().toUpperCase();
      if (crs !== "" && !/^[A-Z]{3}$/.test(crs))
        throw new Error(
          "Station CRS must be exactly 3 letters, e.g. PAD — or leave it empty to disable the departures slide entirely.",
        );
      patch.stationCrs = crs;
    }
    if (args.weatherLabel !== undefined)
      patch.weatherLabel = args.weatherLabel.trim().slice(0, 60) || "—";
    if (args.weatherLat !== undefined)
      patch.weatherLat = clamp(args.weatherLat, -90, 90);
    if (args.weatherLon !== undefined)
      patch.weatherLon = clamp(args.weatherLon, -180, 180);
    if (args.defaultAdDurationSec !== undefined)
      patch.defaultAdDurationSec = clamp(
        Math.round(args.defaultAdDurationSec),
        3,
        3600,
      );
    if (args.infoSlideDurationSec !== undefined)
      patch.infoSlideDurationSec = clamp(
        Math.round(args.infoSlideDurationSec),
        3,
        120,
      );
    if (args.infoSlideKind !== undefined)
      patch.infoSlideKind = args.infoSlideKind;
    if (args.countdownDate !== undefined) {
      if (!Number.isFinite(args.countdownDate) || args.countdownDate <= 0)
        throw new Error("Countdown date must be a valid future date.");
      patch.countdownDate = args.countdownDate;
    }
    if (args.countdownLabel !== undefined)
      patch.countdownLabel =
        args.countdownLabel.trim().slice(0, 60) || "Countdown";

    const existing = await getWorkspaceSettings(ctx, args.workspaceId);
    if (existing) {
      await ctx.db.patch(existing._id, patch);
      return await ctx.db.get(existing._id);
    }
    return await ctx.db.insert("displaySettings", {
      ...defaults(),
      ...patch,
      workspaceId: args.workspaceId,
    });
  },
});

export const regeneratePairingCode = mutation({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args) => {
    const userId = await requireAuth(ctx);
    await requireMembership(ctx, userId, args.workspaceId);
    const existing = await getWorkspaceSettings(ctx, args.workspaceId);
    const pairingCode = generatePairingCode();
    if (!existing) {
      return await ctx.db.insert("displaySettings", {
        ...defaults(),
        pairingCode,
        workspaceId: args.workspaceId,
      });
    }
    await ctx.db.patch(existing._id, {
      pairingCode,
      updatedAt: Date.now(),
    });
    return await ctx.db.get(existing._id);
  },
});

/** Public check a display screen performs once with its pairing code. */
export const verifyPairing = query({
  args: { code: v.string() },
  handler: async (ctx, args) => {
    const all = await ctx.db.query("displaySettings").collect();
    const match = all.find(
      (s) => s.pairingCode.toUpperCase() === args.code.trim().toUpperCase(),
    );
    return { ok: match !== undefined, workspaceId: match?.workspaceId ?? null };
  },
});

/** Public subset consumed by the weather/rail data actions. */
export const getPublicConfig = query({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args) => {
    const s = await getWorkspaceSettings(ctx, args.workspaceId);
    return {
      stationCrs: s?.stationCrs ?? "",
      weatherLabel: s?.weatherLabel ?? "London",
      weatherLat: s?.weatherLat ?? 51.5072,
      weatherLon: s?.weatherLon ?? -0.1276,
    };
  },
});
