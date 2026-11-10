import { v } from "convex/values";
import { api, internal } from "./_generated/api";
import { action, internalMutation, internalQuery } from "./_generated/server";
import type { ActionCtx } from "./_generated/server";

// ---------------------------------------------------------------------------
// Weather — Open-Meteo (free, no API key required)
// ---------------------------------------------------------------------------

const WMO_CONDITIONS: Record<number, string> = {
  0: "Clear sky",
  1: "Mainly clear",
  2: "Partly cloudy",
  3: "Overcast",
  45: "Fog",
  48: "Rime fog",
  51: "Light drizzle",
  53: "Drizzle",
  55: "Dense drizzle",
  56: "Freezing drizzle",
  57: "Freezing drizzle",
  61: "Light rain",
  63: "Rain",
  65: "Heavy rain",
  66: "Freezing rain",
  67: "Freezing rain",
  71: "Light snow",
  73: "Snow",
  75: "Heavy snow",
  77: "Snow grains",
  80: "Light showers",
  81: "Showers",
  82: "Heavy showers",
  85: "Snow showers",
  86: "Snow showers",
  95: "Thunderstorm",
  96: "Thunderstorm, hail",
  99: "Thunderstorm, hail",
};

type GeoResult = {
  id: number;
  name: string;
  region: string;
  lat: number;
  lon: number;
};

/** Resolve a place name to coordinates via Open-Meteo geocoding. */
export const geocodeLocation = action({
  args: { query: v.string() },
  handler: async (ctx, args): Promise<GeoResult[]> => {
    const q = args.query.trim();
    if (q.length < 2) return [];
    const res = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=5&language=en&format=json`,
    );
    if (!res.ok) throw new Error(`Geocoding failed (${res.status})`);
    const data = await res.json();
    return (data?.results ?? []).map(
      (r: { id: number; name: string; admin1?: string; country?: string; latitude: number; longitude: number }): GeoResult => ({
        id: r.id,
        name: r.name,
        region: [r.admin1, r.country].filter(Boolean).join(", "),
        lat: r.latitude,
        lon: r.longitude,
      }),
    );
  },
});

type WeatherNow = {
  label: string;
  tempC: number;
  feelsLikeC: number;
  humidity: number;
  windKph: number;
  code: number;
  condition: string;
  highC: number;
  lowC: number;
};

/** Current conditions + today's high/low for the configured location. */
export const getWeather = action({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args): Promise<WeatherNow> => {
    const cfg = await ctx.runQuery(api.settings.getPublicConfig, {
      workspaceId: args.workspaceId,
    });
    const url =
      `https://api.open-meteo.com/v1/forecast` +
      `?latitude=${cfg.weatherLat}&longitude=${cfg.weatherLon}` +
      `&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m` +
      `&daily=temperature_2m_max,temperature_2m_min&forecast_days=1&timezone=auto`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Weather request failed (${res.status})`);
    const data = await res.json();
    const current = data?.current;
    const daily = data?.daily;
    if (!current) throw new Error("Weather data unavailable");
    const code = typeof current.weather_code === "number" ? current.weather_code : 0;
    return {
      label: cfg.weatherLabel,
      tempC: Math.round(current.temperature_2m ?? 0),
      feelsLikeC: Math.round(current.apparent_temperature ?? 0),
      humidity: Math.round(current.relative_humidity_2m ?? 0),
      windKph: Math.round(current.wind_speed_10m ?? 0),
      code,
      condition: WMO_CONDITIONS[code] ?? "—",
      highC: Math.round(daily?.temperature_2m_max?.[0] ?? 0),
      lowC: Math.round(daily?.temperature_2m_min?.[0] ?? 0),
    };
  },
});

// ---------------------------------------------------------------------------
// Rail departures — National Rail Enquiries Darwin data feeds
// https://opendata.nationalrail.co.uk (free registration required)
// Set NRE_USERNAME and NRE_PASSWORD as environment keys to enable live data.
// ---------------------------------------------------------------------------

type RailRow = {
  std: string;
  etd: string;
  destination: string;
  platform: string | null;
  cancelled: boolean;
};

type RailBoard = {
  isDemo: boolean;
  locationName: string;
  generatedAt: string | null;
  rows: RailRow[];
};

const DARWIN_TOKEN_TTL_MS = 55 * 60 * 1000; // real tokens last ~1h

export const loadRailToken = internalQuery({
  handler: async (ctx) => {
    const t = await ctx.db.query("railTokenCache").first();
    return t && t.expiresAt > Date.now() ? t.token : null;
  },
});

export const saveRailToken = internalMutation({
  args: { token: v.string(), expiresAt: v.number() },
  handler: async (ctx, args) => {
    const t = await ctx.db.query("railTokenCache").first();
    if (t) await ctx.db.replace(t._id, args);
    else await ctx.db.insert("railTokenCache", args);
  },
});

async function getDarwinToken(
  ctx: ActionCtx,
  username: string,
  password: string,
): Promise<string> {
  const cached = await ctx.runQuery(internal.data.loadRailToken);
  if (cached) return cached;
  const res = await fetch("https://opendata.nationalrail.co.uk/api/authenticate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  if (!res.ok) throw new Error(`Darwin authentication failed (${res.status})`);
  const data = await res.json();
  if (!data?.token) throw new Error("Darwin authentication returned no token");
  await ctx.runMutation(internal.data.saveRailToken, {
    token: data.token,
    expiresAt: Date.now() + DARWIN_TOKEN_TTL_MS,
  });
  return data.token;
}

function hhmm(date: Date) {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

/** Plausible departures so the screen never goes blank without credentials. */
function demoBoard(crs: string): RailBoard {
  const t = (offsetMin: number) => hhmm(new Date(Date.now() + offsetMin * 60_000));
  const rows: RailRow[] = [
    { std: t(4), etd: "On time", destination: "Bristol Temple Meads", platform: "3", cancelled: false },
    { std: t(11), etd: "On time", destination: "Oxford", platform: "1", cancelled: false },
    { std: t(18), etd: "+3", destination: "Cardiff Central", platform: "6", cancelled: false },
    { std: t(26), etd: "On time", destination: "Exeter St Davids", platform: "2", cancelled: false },
    { std: t(33), etd: "On time", destination: "Reading", platform: "5", cancelled: false },
    { std: t(41), etd: "Cancelled", destination: "Bath Spa", platform: "4", cancelled: true },
    { std: t(49), etd: "+8", destination: "Hereford", platform: "7", cancelled: false },
    { std: t(57), etd: "On time", destination: "Plymouth", platform: "8", cancelled: false },
  ];
  return {
    isDemo: true,
    locationName: crs,
    generatedAt: new Date().toISOString(),
    rows,
  };
}

/**
 * Live departure board for the configured station (demo data as fallback).
 * Returns null when no station CRS is configured — the departures slide is
 * disabled entirely rather than showing placeholder rows.
 */
export const getRailDepartures = action({
  args: { workspaceId: v.id("workspaces") },
  handler: async (ctx, args): Promise<RailBoard | null> => {
    const cfg = await ctx.runQuery(api.settings.getPublicConfig, {
      workspaceId: args.workspaceId,
    });
    const crs = cfg.stationCrs;
    if (!crs) return null;
    const username = process.env.NRE_USERNAME;
    const password = process.env.NRE_PASSWORD;
    if (!username || !password) return demoBoard(crs);
    try {
      const token = await getDarwinToken(ctx, username, password);
      const res = await fetch("https://opendata.nationalrail.co.uk/api/query", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Auth-Token": token },
        body: JSON.stringify({
          query: `query { departureBoardWithDetails(crs: "${crs}", numRows: 10, timeWindow: 120) { generatedAt locationName crs trainServices { std etd platform destinationName cancelled cancelReason delayReason } } }`,
        }),
      });
      if (!res.ok) throw new Error(`Darwin request failed (${res.status})`);
      const payload = await res.json();
      if (payload?.errors?.length)
        throw new Error(payload.errors[0]?.message ?? "Darwin query error");
      const board = payload?.data?.departureBoardWithDetails;
      if (!board) throw new Error("Departure board unavailable");
      const rows: RailRow[] = (board.trainServices ?? []).map(
        (s: Record<string, unknown>) => ({
          std: (s.std as string) ?? "--:--",
          etd: (s.etd as string) ?? "On time",
          destination: (s.destinationName as string) ?? "—",
          platform: (s.platform as string) ?? null,
          cancelled: Boolean(s.cancelled),
        }),
      );
      return {
        isDemo: false,
        locationName: board.locationName ?? crs,
        generatedAt: board.generatedAt ?? null,
        rows,
      };
    } catch {
      // A signage screen must never go blank — fall back to labelled demo data.
      return demoBoard(crs);
    }
  },
});
