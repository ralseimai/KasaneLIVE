import { authTables } from "@convex-dev/auth/server";
import { defineSchema, defineTable } from "convex/server";
import { Infer, v } from "convex/values";

// default user roles. can add / remove based on the project as needed
export const ROLES = {
  ADMIN: "admin",
  USER: "user",
  MEMBER: "member",
} as const;

export const roleValidator = v.union(
  v.literal(ROLES.ADMIN),
  v.literal(ROLES.USER),
  v.literal(ROLES.MEMBER),
);
export type Role = Infer<typeof roleValidator>;

const schema = defineSchema(
  {
    // default auth tables using convex auth.
    ...authTables, // do not remove or modify

    // the users table is the default users table that is brought in by the authTables
    users: defineTable({
      name: v.optional(v.string()), // name of the user. do not remove
      image: v.optional(v.string()), // image of the user. do not remove
      email: v.optional(v.string()), // email of the user. do not remove
      emailVerificationTime: v.optional(v.number()), // email verification time. do not remove
      isAnonymous: v.optional(v.boolean()), // is the user anonymous. do not remove

      role: v.optional(roleValidator), // role of the user. do not remove
    }).index("email", ["email"]), // index for the email. do not remove or modify

    // add other tables here

    // One workspace owns one display configuration. Users hold memberships
    // (owner/member) in one or more workspaces; invitations let others join.
    workspaces: defineTable({
      name: v.string(),
      createdAt: v.number(),
    }),

    memberships: defineTable({
      workspaceId: v.id("workspaces"),
      userId: v.id("users"),
      role: v.union(v.literal("owner"), v.literal("member")),
      createdAt: v.number(),
    })
      .index("by_workspace", ["workspaceId"])
      .index("by_user", ["userId"])
      .index("by_user_workspace", ["userId", "workspaceId"]),

    // Single-use invite codes (owner-generated, 7-day expiry).
    invitations: defineTable({
      workspaceId: v.id("workspaces"),
      code: v.string(),
      createdBy: v.id("users"),
      expiresAt: v.number(),
      acceptedAt: v.optional(v.number()),
      revokedAt: v.optional(v.number()),
      createdAt: v.number(),
    })
      .index("by_code", ["code"])
      .index("by_workspace", ["workspaceId"]),

    // Advertisements uploaded by administrators, shown full-screen in rotation.
    // scheduleStart/scheduleEnd (ms epochs, optional) limit which days an ad
    // plays (both endpoint days included); timeStart/timeEnd (minutes from
    // local midnight, optional) limit the hours within those days. Evaluated
    // on the display's own clock — see src/lib/schedule.ts.
    ads: defineTable({
      title: v.string(),
      storageId: v.id("_storage"),
      mimeType: v.string(),
      sizeBytes: v.number(),
      durationSec: v.number(),
      sortOrder: v.number(),
      active: v.boolean(),
      scheduleStart: v.optional(v.number()),
      scheduleEnd: v.optional(v.number()),
      timeStart: v.optional(v.number()), // minutes from local midnight
      timeEnd: v.optional(v.number()), // minutes from local midnight
      workspaceId: v.optional(v.id("workspaces")), // legacy rows lack it until claimed
      createdAt: v.number(),
    })
      .index("by_sort_order", ["sortOrder"])
      .index("by_workspace_sort", ["workspaceId", "sortOrder"]),

    // Singleton document holding the screen configuration.
    displaySettings: defineTable({
      screenLabel: v.string(),
      stationCrs: v.string(), // 3-letter National Rail station code, e.g. "PAD"
      weatherLabel: v.string(),
      weatherLat: v.number(),
      weatherLon: v.number(),
      defaultAdDurationSec: v.number(),
      infoSlideDurationSec: v.number(),
      pairingCode: v.string(), // code a display enters once to pair itself
      displayFontId: v.optional(v.id("fonts")), // unset ⇒ Archivo
      bodyFontId: v.optional(v.id("fonts")), // unset ⇒ Inter
      infoSlideKind: v.optional(
        v.union(v.literal("weather"), v.literal("clock"), v.literal("countdown")),
      ), // unset ⇒ weather
      countdownDate: v.optional(v.number()),
      countdownLabel: v.optional(v.string()),
      workspaceId: v.optional(v.id("workspaces")), // one settings doc per workspace
      updatedAt: v.number(),
    }).index("by_workspace", ["workspaceId"]),

    // Cached National Rail Darwin API token (expires ~1h, refreshed lazily).
    railTokenCache: defineTable({
      token: v.string(),
      expiresAt: v.number(),
    }),

    // Custom typefaces uploaded by admins (woff2/woff/ttf/otf).
    fonts: defineTable({
      name: v.string(), // friendly display name
      family: v.string(), // CSS font-family to register as
      storageId: v.id("_storage"),
      format: v.string(), // woff2 | woff | truetype | opentype
      sizeBytes: v.number(),
      workspaceId: v.optional(v.id("workspaces")),
      createdAt: v.number(),
    }).index("by_workspace", ["workspaceId"]),

    // Advanced theming: a palette plus placement controls that a workspace
    // applies to its displays. One row per workspace; absent = stock look.
    displayThemes: defineTable({
      workspaceId: v.id("workspaces"),
      accent: v.string(), // #rrggbb
      background: v.string(),
      ink: v.string(),
      headerAlign: v.union(v.literal("left"), v.literal("center")),
      clock: v.union(
        v.literal("header"),
        v.literal("footer"),
        v.literal("hidden"),
      ),
      footer: v.boolean(),
      board: v.boolean(), // weather + departures share one info screen
      weatherSide: v.union(v.literal("left"), v.literal("right")),
      // Optional so rows saved before these placement choices existed keep
      // reading (see toTheme).
      clockAlign: v.optional(v.union(v.literal("left"), v.literal("center"))),
      weatherAlign: v.optional(
        v.union(v.literal("left"), v.literal("center")),
      ),
      updatedAt: v.number(),
    }).index("by_workspace", ["workspaceId"]),

    // KasaneLIVE Advent — one calendar per workspace. Doors open on the
    // display's own local date through December (or all at once in preview
    // mode). Content is filled in by the studio.
    adventCalendars: defineTable({
      workspaceId: v.id("workspaces"),
      enabled: v.boolean(),
      title: v.string(),
      accent: v.string(), // #rrggbb used for opened doors
      revealMode: v.union(v.literal("auto"), v.literal("all")),
      updatedAt: v.number(),
    }).index("by_workspace", ["workspaceId"]),

    adventDoors: defineTable({
      workspaceId: v.id("workspaces"),
      day: v.number(), // 1–24
      title: v.string(),
      message: v.string(),
      storageId: v.optional(v.id("_storage")), // optional picture behind the door
      mimeType: v.optional(v.string()),
      updatedAt: v.number(),
    }).index("by_workspace_day", ["workspaceId", "day"]),

    // Manual text notices shown on the screen between advert rotations.
    notices: defineTable({
      title: v.string(),
      body: v.string(),
      durationSec: v.number(),
      sortOrder: v.number(),
      active: v.boolean(),
      workspaceId: v.optional(v.id("workspaces")),
      createdAt: v.number(),
    })
      .index("by_sort_order", ["sortOrder"])
      .index("by_workspace_sort", ["workspaceId", "sortOrder"]),
  },
  {
    schemaValidation: false,
  },
);

export default schema;
