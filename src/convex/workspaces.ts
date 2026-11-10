import { getAuthUserId } from "@convex-dev/auth/server";
import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";

const CODE_CHARS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no ambiguous 0/O/1/I/L
const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // invites expire after a week
const INVITE_CODE_LENGTH = 8;

async function requireAuth(ctx: QueryCtx | MutationCtx) {
  const userId = await getAuthUserId(ctx);
  if (userId === null) throw new Error("Not signed in");
  return userId;
}

/** Membership or null — the gate every workspace-scoped function uses. */
export async function getMembership(
  ctx: QueryCtx | MutationCtx,
  userId: Id<"users">,
  workspaceId: Id<"workspaces">,
) {
  return await ctx.db
    .query("memberships")
    .withIndex("by_user_workspace", (q) =>
      q.eq("userId", userId).eq("workspaceId", workspaceId),
    )
    .first();
}

/** Throws unless the caller belongs to the workspace; returns the membership. */
export async function requireMembership(
  ctx: QueryCtx | MutationCtx,
  userId: Id<"users">,
  workspaceId: Id<"workspaces">,
) {
  const m = await getMembership(ctx, userId, workspaceId);
  if (!m) throw new Error("You are not a member of that workspace.");
  return m;
}

/** Throws unless the caller owns the workspace. */
export async function requireOwner(
  ctx: QueryCtx | MutationCtx,
  userId: Id<"users">,
  workspaceId: Id<"workspaces">,
) {
  const m = await requireMembership(ctx, userId, workspaceId);
  if (m.role !== "owner") throw new Error("Only the workspace owner can do that.");
  return m;
}

async function claimOrphans(ctx: MutationCtx, workspaceId: Id<"workspaces">) {
  // Pre-workspace data has no workspaceId; the first studio visit after this
  // release claims it so existing setups keep playing their content.
  for (const table of ["ads", "notices", "fonts", "displaySettings"] as const) {
    const rows = await ctx.db.query(table).collect();
    for (const row of rows) {
      if (row.workspaceId === undefined)
        await ctx.db.patch(row._id, { workspaceId });
    }
  }
}

/** Workspaces the caller belongs to, with their role in each. */
export const listMine = query({
  args: {},
  handler: async (ctx) => {
    const userId = await requireAuth(ctx);
    const memberships = await ctx.db
      .query("memberships")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();
    const result: {
      _id: Id<"workspaces">;
      name: string;
      role: "owner" | "member";
      createdAt: number;
    }[] = [];
    for (const m of memberships) {
      const w = await ctx.db.get(m.workspaceId);
      if (w)
        result.push({ _id: w._id, name: w.name, role: m.role, createdAt: w.createdAt });
    }
    return result.sort((a, b) => a.createdAt - b.createdAt);
  },
});

/**
 * Give the caller a workspace if they have none yet, and claim any legacy
 * (pre-workspace) content for it. Safe to call on every studio load.
 */
export const ensureDefault = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await requireAuth(ctx);
    const existing = await ctx.db
      .query("memberships")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .first();
    if (existing) return existing.workspaceId;

    const now = Date.now();
    const workspaceId = await ctx.db.insert("workspaces", {
      name: "My workspace",
      createdAt: now,
    });
    await ctx.db.insert("memberships", {
      workspaceId,
      userId,
      role: "owner",
      createdAt: now,
    });
    await claimOrphans(ctx, workspaceId);
    return workspaceId;
  },
});

/** Create an additional workspace owned by the caller. */
export const createWorkspace = mutation({
  args: { name: v.string() },
  handler: async (ctx, args) => {
    const userId = await requireAuth(ctx);
    const name = args.name.trim().slice(0, 60) || "Untitled workspace";
    const now = Date.now();
    const workspaceId = await ctx.db.insert("workspaces", { name, createdAt: now });
    await ctx.db.insert("memberships", {
      workspaceId,
      userId,
      role: "owner",
      createdAt: now,
    });
    return workspaceId;
  },
});

async function generateInviteCode(ctx: QueryCtx | MutationCtx): Promise<string> {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    let code = "";
    for (let i = 0; i < INVITE_CODE_LENGTH; i += 1)
      code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    const clash = await ctx.db
      .query("invitations")
      .withIndex("by_code", (q) => q.eq("code", code))
      .first();
    if (!clash) return code;
  }
  throw new Error("Could not generate an invite code — try again.");
}

/** Owner: mint a fresh single-use invite code (7-day expiry). */
export const createInvite = mutation({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args) => {
    const userId = await requireAuth(ctx);
    await requireOwner(ctx, userId, args.workspaceId);
    const now = Date.now();
    const inviteId = await ctx.db.insert("invitations", {
      workspaceId: args.workspaceId,
      code: await generateInviteCode(ctx),
      createdBy: userId,
      expiresAt: now + INVITE_TTL_MS,
      createdAt: now,
    });
    return await ctx.db.get(inviteId);
  },
});

/**
 * Owner: outstanding invites for the workspace. Returns null for non-owners
 * rather than throwing — the studio subscribes unconditionally and a query
 * error would take the whole page down.
 */
export const listInvites = query({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args) => {
    const userId = await requireAuth(ctx);
    const self = await getMembership(ctx, userId, args.workspaceId);
    if (!self || self.role !== "owner") return null;
    const all = await ctx.db
      .query("invitations")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", args.workspaceId))
      .collect();
    const now = Date.now();
    return all
      .filter((i) => !i.acceptedAt && !i.revokedAt && i.expiresAt > now)
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((i) => ({
        _id: i._id,
        code: i.code,
        expiresAt: i.expiresAt,
        createdAt: i.createdAt,
      }));
  },
});

/** Owner: void an outstanding invite. */
export const revokeInvite = mutation({
  args: { workspaceId: v.id("workspaces"), inviteId: v.id("invitations") },
  handler: async (ctx, args) => {
    const userId = await requireAuth(ctx);
    await requireOwner(ctx, userId, args.workspaceId);
    const invite = await ctx.db.get(args.inviteId);
    if (!invite || invite.workspaceId !== args.workspaceId) return;
    await ctx.db.patch(args.inviteId, { revokedAt: Date.now() });
  },
});

/** Redeem an invite code: grants membership (idempotent if already a member). */
export const joinWithCode = mutation({
  args: { code: v.string() },
  handler: async (ctx, args) => {
    const userId = await requireAuth(ctx);
    const code = args.code.trim().toUpperCase();
    const invite = await ctx.db
      .query("invitations")
      .withIndex("by_code", (q) => q.eq("code", code))
      .first();
    const now = Date.now();
    if (!invite || invite.revokedAt || invite.expiresAt <= now)
      throw new Error("That invite code is invalid, used, or expired.");
    const workspace = await ctx.db.get(invite.workspaceId);
    if (!workspace) throw new Error("That workspace no longer exists.");

    const existing = await getMembership(ctx, userId, invite.workspaceId);
    // Already redeemed: succeeding for the same member keeps double-submits
    // (link opened twice, StrictMode effects) from toasting a failure.
    if (invite.acceptedAt) {
      if (existing) return { workspaceId: invite.workspaceId, name: workspace.name };
      throw new Error("That invite code has already been used.");
    }
    if (!existing) {
      await ctx.db.insert("memberships", {
        workspaceId: invite.workspaceId,
        userId,
        role: "member",
        createdAt: now,
      });
    }
    await ctx.db.patch(invite._id, { acceptedAt: now });
    return { workspaceId: invite.workspaceId, name: workspace.name };
  },
});

/** Members of a workspace, joined with their account details. */
export const listMembers = query({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args) => {
    const userId = await requireAuth(ctx);
    const self = await requireMembership(ctx, userId, args.workspaceId);
    const rows = await ctx.db
      .query("memberships")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", args.workspaceId))
      .collect();
    const result: {
      userId: Id<"users">;
      name: string;
      email: string | null;
      role: "owner" | "member";
      isSelf: boolean;
    }[] = [];
    for (const m of rows) {
      const user = await ctx.db.get(m.userId);
      result.push({
        userId: m.userId,
        name: user?.name || user?.email?.split("@")[0] || "Unnamed",
        email: user?.email ?? null,
        role: m.role,
        isSelf: m.userId === self.userId,
      });
    }
    return result.sort((a, b) =>
      a.role === b.role ? a.name.localeCompare(b.name) : a.role === "owner" ? -1 : 1,
    );
  },
});

/** Owner: remove another member (owners and self are protected). */
export const removeMember = mutation({
  args: { workspaceId: v.id("workspaces"), userId: v.id("users") },
  handler: async (ctx, args) => {
    const callerId = await requireAuth(ctx);
    await requireOwner(ctx, callerId, args.workspaceId);
    const target = await getMembership(ctx, args.userId, args.workspaceId);
    if (!target) return;
    if (target.role === "owner")
      throw new Error("Owners can't be removed — hand over ownership first.");
    await ctx.db.delete(target._id);
  },
});
