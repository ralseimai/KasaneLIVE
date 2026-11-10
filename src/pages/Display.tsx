import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useTheme } from "@/components/Theme";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { api } from "@/convex/_generated/api";
import { Mark, Wordmark } from "@/components/Logo";
import { isWithinSchedule } from "@/lib/schedule";
import {
  getPairedWorkspaceId,
  setPairedWorkspaceId,
  usePairedWorkspaceId,
} from "@/lib/workspace";
import type { Id } from "@/convex/_generated/dataModel";
import { useAction, useQuery } from "convex/react";
import { AnimatePresence, motion } from "framer-motion";
import type { Variants } from "framer-motion";
import {
  Info,
  Loader2,
  Maximize2,
  Minimize2,
  Moon,
  MoreHorizontal,
  Pause,
  Play,
  Sun,
  Unplug,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import type { FunctionReturnType } from "convex/server";

const PAIR_KEY = "kasanelive.pairing.ok";

type DisplayData = FunctionReturnType<typeof api.ads.getDisplayData>;
type Ad = DisplayData["ads"][number] & {
  scheduleStart: number | null;
  scheduleEnd: number | null;
  timeStart: number | null;
  timeEnd: number | null;
};
type Notice = DisplayData["notices"][number];
type ScreenSettings = NonNullable<DisplayData["settings"]>;
type ScreenTheme = NonNullable<DisplayData["theme"]>;

// Slide choreography. A slide's container never moves: the chrome (header
// frame, eyebrow, clock, footer) holds its position and only crossfades, the
// title floats up from the bottom with a fade, and the body drifts in from the
// side. "wait" keeps the outgoing and incoming slides from overlapping, so
// both the exit and the entrance animations are actually visible.
const SLIDE_VARIANTS: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.06, delayChildren: 0.02 } },
  exit: {},
};

const AD_VARIANTS: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.6, ease: "easeInOut" } },
  exit: { opacity: 0, transition: { duration: 0.4, ease: "easeInOut" } },
};

const CHROME_VARIANTS: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.45, ease: "easeOut" } },
  exit: { opacity: 0, transition: { duration: 0.25, ease: "easeIn" } },
};

const TITLE_VARIANTS: Variants = {
  hidden: { y: 30, opacity: 0 },
  visible: {
    y: 0,
    opacity: 1,
    transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] },
  },
  exit: { y: 22, opacity: 0, transition: { duration: 0.3, ease: "easeIn" } },
};

const BODY_VARIANTS: Variants = {
  hidden: { x: 56, opacity: 0 },
  visible: {
    x: 0,
    opacity: 1,
    transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] },
  },
  exit: { x: -40, opacity: 0, transition: { duration: 0.3, ease: "easeIn" } },
};
type WeatherData = FunctionReturnType<typeof api.data.getWeather>;
type RailData = FunctionReturnType<typeof api.data.getRailDepartures>;

type Slide =
  | { kind: "ad"; key: string; duration: number; ad: Ad }
  | { kind: "weather"; key: string; duration: number }
  | { kind: "clock"; key: string; duration: number }
  | { kind: "countdown"; key: string; duration: number }
  | { kind: "rail"; key: string; duration: number }
  | { kind: "board"; key: string; duration: number }
  | { kind: "notice"; key: string; duration: number; notice: Notice }
  | {
      kind: "advent";
      key: string;
      duration: number;
      advent: NonNullable<DisplayData["advent"]>;
    }
  | { kind: "empty"; key: string; duration: number };

function useNow(intervalMs: number) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

function Clock({ className }: { className?: string }) {
  const now = useNow(1000);
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  return (
    <span className={`tabular-nums ${className ?? ""}`}>
      {hh}
      <span className="animate-pulse">:</span>
      {mm}
    </span>
  );
}

function DateLine({ className }: { className?: string }) {
  const now = useNow(30_000);
  const text = new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(now);
  return <span className={className}>{text}</span>;
}

function PairGate({ onPaired }: { onPaired: () => void }) {
  const [code, setCode] = useState("");
  const [submitted, setSubmitted] = useState<string | null>(null);
  const check = useQuery(
    api.settings.verifyPairing,
    submitted ? { code: submitted } : "skip",
  );

  useEffect(() => {
    if (check?.ok && check.workspaceId) {
      localStorage.setItem(PAIR_KEY, "1");
      setPairedWorkspaceId(check.workspaceId);
      onPaired();
    }
  }, [check, onPaired]);

  const showError = submitted !== null && check !== undefined && !check.ok;

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-white dark:bg-neutral-950 px-6 text-neutral-950 dark:text-neutral-100">
      <div className="w-full max-w-sm">
        <div className="flex items-center gap-3">
          <Mark className="size-8" />
          <Wordmark className="text-sm" />
        </div>
        <h1 className="mt-12 text-2xl font-light tracking-tight">
          Pair this screen
        </h1>
        <p className="mt-3 text-sm leading-6 text-neutral-500 dark:text-neutral-400">
          Enter the pairing code shown in the studio, under Screen settings.
          The screen remembers it until cleared.
        </p>
        <form
          className="mt-10"
          onSubmit={(e) => {
            e.preventDefault();
            setSubmitted(code);
          }}
        >
          <Input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            maxLength={6}
            placeholder="······"
            autoFocus
            className="h-14 border-neutral-300 text-center font-mono text-2xl uppercase tracking-[0.4em] dark:border-neutral-700"
          />
          {showError && (
            <p className="mt-3 text-sm text-red-600">
              That code doesn&apos;t match — check and try again.
            </p>
          )}
          <Button
            type="submit"
            disabled={code.length !== 6 || submitted === code}
            className="mt-4 h-12 w-full bg-signal text-white hover:bg-signal/85"
          >
            {submitted && check === undefined ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              "Pair screen"
            )}
          </Button>
        </form>
      </div>
    </main>
  );
}

function toggleFullscreen() {
  if (document.fullscreenElement) void document.exitFullscreen();
  else void document.documentElement.requestFullscreen();
}

export default function Display() {
  // Screens paired before workspaces existed hold the old flag but no
  // workspace — they simply pair again once.
  const [paired, setPaired] = useState(
    () => localStorage.getItem(PAIR_KEY) === "1" && Boolean(getPairedWorkspaceId()),
  );
  if (!paired) return <PairGate onPaired={() => setPaired(true)} />;
  return <Kiosk onUnpair={() => setPaired(false)} />;
}

function Kiosk({ onUnpair }: { onUnpair: () => void }) {
  const workspaceId = usePairedWorkspaceId() as Id<"workspaces"> | null;
  const data = useQuery(
    api.ads.getDisplayData,
    workspaceId ? { workspaceId } : "skip",
  );
  const getWeather = useAction(api.data.getWeather);
  const getRail = useAction(api.data.getRailDepartures);

  // No CRS configured → departures slide disabled entirely: no polling,
  // no cached rows, nothing to show.
  const railEnabled = Boolean(data?.settings?.stationCrs);
  const theme = data?.theme ?? null;

  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [rail, setRail] = useState<RailData | null>(null);

  // Pull live data; keep the last good values on screen if a fetch fails.
  useEffect(() => {
    if (!workspaceId) return;
    let cancelled = false;
    const loadWeather = async () => {
      try {
        const w = await getWeather({ workspaceId });
        if (!cancelled) setWeather(w);
      } catch {
        /* keep previous */
      }
    };
    const loadRail = async () => {
      try {
        const r = await getRail({ workspaceId });
        if (!cancelled) setRail(r);
      } catch {
        /* keep previous */
      }
    };
    void loadWeather();
    if (railEnabled) void loadRail();
    const w = setInterval(loadWeather, 5 * 60 * 1000);
    const r = railEnabled ? setInterval(loadRail, 90 * 1000) : undefined;
    return () => {
      cancelled = true;
      clearInterval(w);
      if (r) clearInterval(r);
    };
  }, [getWeather, getRail, railEnabled, workspaceId]);

  // Preload advertisement images so crossfades stay clean.
  useEffect(() => {
    data?.ads.forEach((ad) => {
      const img = new Image();
      img.src = ad.url;
    });
  }, [data]);

  // Minute tick so scheduled adverts enter/leave the rotation on time,
  // even if no underlying data changed while the screen was running.
  const [nowTick, setNowTick] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNowTick(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  // Adverts play in order first; info slides (weather, departures, notices)
  // run once after the full set has shown, then the rotation repeats. Without
  // a station CRS the departures slide never appears. Scheduled adverts only
  // play inside their window, judged against this screen's own clock so
  // date + time-of-day rules follow the display's timezone.
  const sequence = useMemo<Slide[]>(() => {
    if (!data) return [];
    const infoDur = data.settings?.infoSlideDurationSec ?? 10;
    const ads = data.ads.filter((a) =>
      isWithinSchedule(a, new Date(nowTick)),
    );
    const notices = data.notices;

    // The combined board carries weather (and departures when a station is
    // configured), so it takes the place of those standalone slides.
    const board = Boolean(data.theme?.board);
    const primaryKind = data.settings?.infoSlideKind ?? "weather";
    const primaryDuration =
      primaryKind === "clock"
        ? Math.max(infoDur, 30) // clock holds a while longer
        : infoDur;
    // Skip the countdown slot when no target date is configured, and the
    // weather slot when the combined board already shows it.
    const primaryUsable =
      (primaryKind !== "countdown" || Boolean(data.settings?.countdownDate)) &&
      !(board && primaryKind === "weather");
    const infoSlides: Slide[] = primaryUsable
      ? [
          {
            kind: primaryKind,
            key: primaryKind,
            duration: primaryDuration,
          },
        ]
      : [];
    if (board) {
      infoSlides.push({
        kind: "board",
        key: "board",
        duration: Math.max(infoDur * 2, 20),
      });
    } else if (railEnabled) {
      infoSlides.push({ kind: "rail", key: "rail", duration: infoDur });
    }
    notices.forEach((notice) => {
      infoSlides.push({
        kind: "notice",
        key: `notice-${notice.id}`,
        duration: notice.durationSec,
        notice,
      });
    });
    // KasaneLIVE Advent keeps the screen a little longer than a normal info
    // slide — there are 24 doors to read at once.
    if (data.advent) {
      infoSlides.push({
        kind: "advent",
        key: "advent",
        duration: Math.max(infoDur * 2, 24),
        advent: data.advent,
      });
    }

    if (ads.length === 0) return infoSlides;

    const seq: Slide[] = [];
    ads.forEach((ad) => {
      seq.push({ kind: "ad", key: `ad-${ad.id}`, duration: ad.durationSec, ad });
    });
    return [...seq, ...infoSlides];
  }, [data, railEnabled, nowTick]);

  const [idx, setIdx] = useState(0);
  const [frozen, setFrozen] = useState(false);
  const [frozenSlide, setFrozenSlide] = useState<Slide | null>(null);
  const [workspaceInfoOpen, setWorkspaceInfoOpen] = useState(false);
  const [unpairConfirmOpen, setUnpairConfirmOpen] = useState(false);
  const { theme: appTheme, setTheme, resolved } = useTheme();

  // Latest sequence without re-arming the slide timer on data refreshes —
  // otherwise a long clock hold gets restarts on every subscription update
  // and slides after it (notices) can be postponed indefinitely.
  const sequenceRef = useRef(sequence);
  useEffect(() => {
    sequenceRef.current = sequence;
  }, [sequence]);

  // True once the sequence has slides. The timer must re-arm when this flips
  // (first data load, or a refill after every slide left the rotation) —
  // otherwise idx never advances and the screen sticks on one slide.
  const seqReady = sequence.length > 0;

  useEffect(() => {
    const seq = sequenceRef.current;
    if (!seqReady || seq.length === 0 || frozen) return;
    const slide = seq[idx % seq.length];
    const delayMs = Math.max(1, slide.duration) * 1000;
    const t = setTimeout(() => {
      const len = sequenceRef.current.length;
      if (len > 0) setIdx((i) => (i + 1) % len);
    }, delayMs);
    return () => clearTimeout(t);
    // Re-arm only when the displayed slide changes or the rotation empties/
    // refills — not on every live-data refresh (which would restart long
    // holds indefinitely).
  }, [frozen, idx, seqReady]);

  const [isFullscreen, setIsFullscreen] = useState(false);
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "f") toggleFullscreen();
      if (e.key === "Escape") {
        setWorkspaceInfoOpen(false);
        setUnpairConfirmOpen(false);
      }
    };
    document.addEventListener("fullscreenchange", onFs);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("fullscreenchange", onFs);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  if (sequence.length === 0 && !frozenSlide) {
    return (
      <main className="flex h-screen w-screen items-center justify-center bg-black">
        <Mark className="size-12 opacity-40" />
      </main>
    );
  }

  const slide = frozenSlide ?? sequence[idx % sequence.length];

  // Advanced theming: the palette rides on the kiosk root as CSS variables so
  // the whole rotation picks it up (see .display-themed in index.css).
  const themeStyle = theme
    ? ({
        "--display-bg": theme.background,
        "--display-ink": theme.ink,
        "--display-accent": theme.accent,
        backgroundColor: theme.background,
        color: theme.ink,
      } as CSSProperties)
    : undefined;

  return (
    <main
      className={`relative h-screen w-screen overflow-hidden bg-white text-neutral-950 dark:bg-neutral-950 dark:text-neutral-100 ${
        theme ? "display-themed" : ""
      }`}
      style={themeStyle}
    >
      {/* The container holds still while the slide's parts choreograph
          themselves (see the variant blocks above). Full-bleed adverts
          crossfade. Keying on the slide itself (not the tick) keeps a
          repeating slide still. */}
      <AnimatePresence initial={false} mode="wait">
        <motion.div
          key={slide.key}
          className="absolute inset-0 bg-white dark:bg-neutral-950"
          style={theme ? { backgroundColor: theme.background } : undefined}
          variants={slide.kind === "ad" ? AD_VARIANTS : SLIDE_VARIANTS}
          initial="hidden"
          animate="visible"
          exit="exit"
        >
          {slide.kind === "ad" && <AdSlide ad={slide.ad} />}
          {slide.kind === "clock" && (
            <ClockSlide settings={data?.settings ?? null} theme={theme} />
          )}
          {slide.kind === "countdown" && (
            <CountdownSlide settings={data?.settings ?? null} theme={theme} />
          )}
          {slide.kind === "notice" && (
            <NoticeSlide
              notice={slide.notice}
              settings={data?.settings ?? null}
              theme={theme}
            />
          )}
          {slide.kind === "advent" && (
            <AdventSlide
              advent={slide.advent}
              settings={data?.settings ?? null}
              theme={theme}
            />
          )}
          {slide.kind === "weather" && (
            <WeatherSlide
              weather={weather}
              settings={data?.settings ?? null}
              theme={theme}
            />
          )}
          {slide.kind === "rail" && (
            <DeparturesSlide
              rail={rail}
              settings={data?.settings ?? null}
              theme={theme}
            />
          )}
          {slide.kind === "board" && (
            <BoardSlide
              weather={weather}
              rail={rail}
              settings={data?.settings ?? null}
              theme={theme}
            />
          )}
          {slide.kind === "empty" && <EmptySlide />}
        </motion.div>
      </AnimatePresence>
      <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 opacity-40 backdrop-blur transition-opacity hover:opacity-100 focus-within:opacity-100">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="outline"
              className="h-11 rounded-full border-neutral-300/70 bg-neutral-100/90 px-4 text-neutral-700 shadow-sm dark:border-neutral-700/70 dark:bg-neutral-900/90 dark:text-neutral-200"
              aria-label="Display options"
            >
              <MoreHorizontal className="mr-2 size-4" />
              Options
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" side="top" className="w-56">
            <DropdownMenuLabel>Display options</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={() => {
                if (frozen) {
                  setFrozen(false);
                  setFrozenSlide(null);
                } else {
                  setFrozenSlide(slide);
                  setFrozen(true);
                }
              }}
            >
              {frozen ? <Play /> : <Pause />}
              {frozen ? "Resume rotation" : "Freeze on this slide"}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={() => setWorkspaceInfoOpen(true)}>
              <Info />
              Workspace information
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => setTheme(resolved === "dark" ? "light" : "dark")}
            >
              {resolved === "dark" ? <Sun /> : <Moon />}
              Switch to {resolved === "dark" ? "light" : "dark"} mode
              {appTheme === "system" ? " (override system)" : ""}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              onSelect={() => setUnpairConfirmOpen(true)}
            >
              <Unplug />
              Unpair this display
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <button
          type="button"
          onClick={toggleFullscreen}
          aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
          className="rounded-full border border-neutral-300/70 bg-neutral-100/90 p-3 text-neutral-600 shadow-sm transition-colors hover:bg-neutral-200 dark:border-neutral-700/70 dark:bg-neutral-900/90 dark:text-neutral-300 dark:hover:bg-neutral-800"
        >
          {isFullscreen ? (
            <Minimize2 className="size-4" />
          ) : (
            <Maximize2 className="size-4" />
          )}
        </button>
      </div>
      <Dialog open={workspaceInfoOpen} onOpenChange={setWorkspaceInfoOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Workspace information</DialogTitle>
            <DialogDescription>
              Details for the workspace currently paired with this display.
            </DialogDescription>
          </DialogHeader>
          <dl className="grid gap-4 text-sm">
            <div>
              <dt className="text-muted-foreground">Workspace</dt>
              <dd className="mt-1 font-medium">{data?.workspaceName ?? "Loading…"}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Screen</dt>
              <dd className="mt-1 font-medium">{data?.settings?.screenLabel ?? "Not configured"}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Paired workspace ID</dt>
              <dd className="mt-1 break-all font-mono text-xs">{workspaceId ?? "Unavailable"}</dd>
            </div>
          </dl>
        </DialogContent>
      </Dialog>
      <AlertDialog open={unpairConfirmOpen} onOpenChange={setUnpairConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Unpair this display?</AlertDialogTitle>
            <AlertDialogDescription>
              This screen will stop showing this workspace and return to the pairing-code screen. You can pair it again at any time.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep paired</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                localStorage.removeItem(PAIR_KEY);
                setPairedWorkspaceId(null);
                setFrozen(false);
                setFrozenSlide(null);
                onUnpair();
              }}
            >
              Unpair display
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}

function AdSlide({ ad }: { ad: Ad }) {
  return (
    <div className="flex h-full w-full items-center justify-center bg-black">
      <img
        src={ad.url}
        alt={ad.title}
        draggable={false}
        className="h-full w-full object-contain"
      />
    </div>
  );
}

/**
 * Renders notice lines at the base display size, then scales the whole block
 * down just enough to fit the available height (floor 35% so text stays
 * legible). Re-measures when the viewport, fullscreen state, or fonts change.
 */
function AutoFitLines({ lines }: { lines: string[] }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const BASE = "clamp(1.6rem, 4.2vw, 4rem)";

  useEffect(() => {
    const container = containerRef.current;
    const inner = innerRef.current;
    if (!container || !inner) return;

    const measure = () => {
      let s = 1;
      for (let i = 0; i < 10; i += 1) {
        inner.style.fontSize = `calc(${BASE} * ${s})`;
        inner.style.rowGap = `calc(1.5rem * ${s})`;
        if (inner.scrollHeight <= container.clientHeight) break;
        if (s <= 0.35) break;
        s *= 0.9;
      }
      setScale(s);
    };

    // Re-measure on viewport size changes and after custom fonts load.
    const ro = new ResizeObserver(() => {
      requestAnimationFrame(measure);
    });
    ro.observe(container);
    document.fonts?.ready.then(() => {
      requestAnimationFrame(measure);
    });
    requestAnimationFrame(measure);

    return () => ro.disconnect();
  }, [lines]);

  return (
    <div ref={containerRef} className="flex h-full min-h-0 w-full items-center">
      <div
        ref={innerRef}
        className="flex w-full flex-col items-start border-l-2 border-neutral-200 pl-8 dark:border-neutral-800"
        style={{ fontSize: `calc(${BASE} * ${scale})`, rowGap: `calc(1.5rem * ${scale})` }}
      >
        {lines.map((line, i) => (
          <p
            key={i}
            className="font-extralight leading-[1.15] tracking-tight dark:text-neutral-100"
          >
            {line}
          </p>
        ))}
      </div>
    </div>
  );
}

function ClockSlide({
  settings,
  theme,
}: {
  settings: ScreenSettings | null;
  theme: ScreenTheme | null;
}) {
  return (
    <div className="display-surface flex h-full w-full flex-col">
      <motion.header
        variants={CHROME_VARIANTS}
        className="flex items-start justify-between border-b border-neutral-200 px-[6vw] pb-7 pt-[6vh] dark:border-neutral-800"
      >
        <p className="text-[11px] font-medium uppercase tracking-[0.35em] text-neutral-400 dark:text-neutral-500">
          Time
        </p>
        <DateLine className="text-[clamp(1rem,1.8vw,1.6rem)] font-light uppercase tracking-[0.2em] text-neutral-400 dark:text-neutral-500" />
      </motion.header>
      <motion.div
        variants={BODY_VARIANTS}
        className={`flex flex-1 items-center px-[6vw] ${
          theme?.clockAlign === "center" ? "justify-center" : ""
        }`}
      >
        <Clock className="text-[clamp(7rem,20vw,20rem)] font-extralight leading-[0.85] tracking-[-0.04em] tabular-nums dark:text-neutral-100" />
      </motion.div>
      <SlideFooter screenLabel={settings?.screenLabel} theme={theme} />
    </div>
  );
}

function daysUntil(target: number, now: number): number {
  const a = new Date(target); a.setHours(0, 0, 0, 0);
  const b = new Date(now); b.setHours(0, 0, 0, 0);
  return Math.round((a.getTime() - b.getTime()) / 86_400_000);
}

function CountdownSlide({
  settings,
  theme,
}: {
  settings: ScreenSettings | null;
  theme: ScreenTheme | null;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);
  const target = settings?.countdownDate ?? null;
  const days = target === null ? null : daysUntil(target, now);

  return (
    <div className="display-surface flex h-full w-full flex-col">
      <motion.header
        variants={CHROME_VARIANTS}
        className="flex items-start justify-between border-b border-neutral-200 px-[6vw] pb-7 pt-[6vh] dark:border-neutral-800"
      >
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.35em] text-neutral-400 dark:text-neutral-500">
            Countdown
          </p>
          <motion.p
            variants={TITLE_VARIANTS}
            className="mt-3 text-[clamp(1.5rem,3vw,2.75rem)] font-light leading-none tracking-tight dark:text-neutral-100"
          >
            {settings?.countdownLabel ?? "Countdown"}
          </motion.p>
        </div>
        {(theme?.clock ?? "header") === "header" && (
          <Clock className="text-[clamp(1.5rem,3vw,2.75rem)] font-light text-neutral-400 dark:text-neutral-500" />
        )}
      </motion.header>
      <motion.div
        variants={BODY_VARIANTS}
        className={`flex flex-1 items-center px-[6vw] ${
          theme?.clockAlign === "center" ? "justify-center" : ""
        }`}
      >
        {days === null ? null : (
          <div
            className={`flex w-full items-baseline gap-6 ${
              theme?.clockAlign === "center" ? "justify-center" : ""
            }`}
          >
            <span className="text-[clamp(7rem,20vw,20rem)] font-extralight leading-[0.85] tracking-[-0.04em] tabular-nums dark:text-neutral-100">
              {days}
          </span>
            <span className="pb-[2vh] text-[clamp(1.4rem,3vw,2.6rem)] font-light tracking-tight text-neutral-400 dark:text-neutral-500">
              {days === 1 ? "day" : "days"}
              {days < 0 ? " ago" : " to go"}
            </span>
          </div>
        )}
      </motion.div>
      <SlideFooter screenLabel={settings?.screenLabel} theme={theme} />
    </div>
  );
}

function NoticeSlide({
  notice,
  settings,
  theme,
}: {
  notice: Notice;
  settings: ScreenSettings | null;
  theme: ScreenTheme | null;
}) {
  return (
    <div className="display-surface flex h-full w-full flex-col">
      <InfoHeader eyebrow="Notice" title={notice.title} theme={theme} />
      <motion.div
        variants={BODY_VARIANTS}
        className="flex min-h-0 flex-1 px-[6vw]"
      >
        <AutoFitLines lines={notice.body.split("\n")} />
      </motion.div>
      <SlideFooter screenLabel={settings?.screenLabel} theme={theme} />
    </div>
  );
}

function AdventSlide({
  advent,
  settings,
  theme,
}: {
  advent: NonNullable<DisplayData["advent"]>;
  settings: ScreenSettings | null;
  theme: ScreenTheme | null;
}) {
  const now = useNow(60_000);
  // Doors follow this screen's own calendar: throughout December, day N opens
  // on the Nth. Preview mode opens the whole calendar for checking content.
  const today =
    now.getMonth() === 11 ? Math.min(24, now.getDate()) : 0;
  const revealAll = advent.revealMode === "all";
  const isOpen = (day: number) =>
    revealAll || (today >= 1 && day <= today);
  const isToday = (day: number) => !revealAll && today >= 1 && day === today;

  const byDay = new Map(advent.doors.map((door) => [door.day, door]));
  const featured =
    (today >= 1 ? byDay.get(today) : undefined) ??
    [...advent.doors]
      .filter((door) => isOpen(door.day))
      .sort((a, b) => b.day - a.day)[0] ??
    advent.doors[0] ??
    null;

  const dayLine = revealAll
    ? "Preview · every door open"
    : today >= 1
      ? `Day ${today} of 24`
      : "Doors open through December";

  return (
    <div className="display-surface flex h-full w-full flex-col">
      <motion.header
        variants={CHROME_VARIANTS}
        className="flex items-start justify-between border-b border-neutral-200 px-[6vw] pb-7 pt-[6vh] dark:border-neutral-800"
      >
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.35em] text-neutral-400 dark:text-neutral-500">
            Advent
          </p>
          <motion.p
            variants={TITLE_VARIANTS}
            className="mt-3 text-[clamp(1.5rem,3vw,2.75rem)] font-light leading-none tracking-tight"
          >
            {advent.title}
          </motion.p>
        </div>
        <div className="text-right">
          <p
            className="text-[11px] font-medium uppercase tracking-[0.3em]"
            style={{ color: advent.accent }}
          >
            {dayLine}
          </p>
          {(theme?.clock ?? "header") === "header" && (
            <Clock className="mt-2 text-[clamp(1.2rem,2.2vw,2rem)] font-light text-neutral-400 dark:text-neutral-500" />
          )}
        </div>
      </motion.header>

      <motion.div
        variants={BODY_VARIANTS}
        className="flex min-h-0 flex-1 items-center gap-[3vw] px-[6vw] py-[4vh]"
      >
        <div className="grid h-full w-[56%] grid-cols-6 grid-rows-4 gap-[max(0.4rem,0.8vw)]">
          {Array.from({ length: 24 }, (_, i) => i + 1).map((day) => {
            const door = byDay.get(day);
            const open = isOpen(day);
            const todayDoor = isToday(day);
            return (
              <div
                key={day}
                className={`flex flex-col items-center justify-center overflow-hidden rounded-lg border ${
                  todayDoor
                    ? "border-transparent"
                    : open
                      ? "border-transparent"
                      : "border-neutral-200 bg-neutral-50 text-neutral-300 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-700"
                }`}
                style={
                  todayDoor
                    ? { backgroundColor: advent.accent, color: "#ffffff" }
                    : open
                      ? {
                          backgroundColor: `${advent.accent}1f`,
                          color: advent.accent,
                        }
                      : undefined
                }
              >
                <span className="text-[clamp(1.1rem,2.2vw,2.2rem)] font-light leading-none tabular-nums">
                  {day}
                </span>
                {open && door?.title && (
                  <span className="mt-[0.6vh] line-clamp-1 px-1.5 text-[clamp(0.45rem,0.7vw,0.72rem)] uppercase tracking-[0.18em] opacity-70">
                    {door.title}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex h-full min-w-0 flex-1 flex-col justify-center border-l border-neutral-200 pl-[3vw] dark:border-neutral-800">
          {featured && isOpen(featured.day) ? (
            <>
              <p
                className="text-[11px] font-medium uppercase tracking-[0.35em]"
                style={{ color: advent.accent }}
              >
                {isToday(featured.day) ? `Today · Day ${featured.day}` : `Day ${featured.day}`}
              </p>
              {featured.imageUrl && (
                <img
                  src={featured.imageUrl}
                  alt={featured.title || `Day ${featured.day}`}
                  className="mt-[2.5vh] max-h-[30vh] w-full rounded-lg object-cover"
                />
              )}
              {featured.title && (
                <p className="mt-[2.5vh] text-[clamp(1.5rem,2.8vw,2.8rem)] font-light leading-tight tracking-tight">
                  {featured.title}
                </p>
              )}
              {featured.message && (
                <p className="mt-[2vh] line-clamp-6 whitespace-pre-line text-[clamp(0.95rem,1.5vw,1.35rem)] font-light leading-relaxed text-neutral-500 dark:text-neutral-400">
                  {featured.message}
                </p>
              )}
            </>
          ) : (
            <>
              <p className="text-[11px] font-medium uppercase tracking-[0.35em] text-neutral-400 dark:text-neutral-500">
                {today >= 1 ? "Nothing behind this door" : "Coming in December"}
              </p>
              <p className="mt-[2.5vh] text-[clamp(1.5rem,2.8vw,2.8rem)] font-extralight leading-tight tracking-tight text-neutral-400 dark:text-neutral-500">
                {today >= 1
                  ? "Fill it in from the studio."
                  : "One door opens each day."}
              </p>
            </>
          )}
        </div>
      </motion.div>

      <SlideFooter screenLabel={settings?.screenLabel} theme={theme} />
    </div>
  );
}

function WeatherPane({ weather }: { weather: WeatherData | null }) {
  if (!weather) {
    return (
      <section className="flex min-h-0 items-center">
        <p className="text-[clamp(3rem,8vw,7rem)] font-extralight text-neutral-300 dark:text-neutral-600">
          —
        </p>
      </section>
    );
  }
  return (
    <section className="flex min-h-0 flex-col justify-center">
      <p className="text-[10px] font-medium uppercase tracking-[0.3em] text-neutral-400 dark:text-neutral-500">
        Weather
      </p>
      <div className="mt-[2.5vh] flex flex-wrap items-end gap-x-[2vw] gap-y-3">
        <p className="text-[clamp(4.5rem,11vw,11rem)] font-extralight leading-[0.85] tracking-[-0.05em] tabular-nums">
          {weather.tempC}°
        </p>
        <div className="pb-[1.5vh]">
          <p className="text-[clamp(1.1rem,2vw,1.9rem)] font-light leading-tight tracking-tight">
            {weather.condition}
          </p>
          <p className="mt-2 text-[clamp(0.8rem,1.2vw,1.1rem)] font-light tabular-nums text-neutral-400 dark:text-neutral-500">
            High {weather.highC}° · Low {weather.lowC}°
          </p>
        </div>
      </div>
      <dl className="mt-[4vh] grid grid-cols-3 divide-x divide-neutral-200 border-t border-neutral-200 pt-5 dark:border-neutral-800">
        <InfoCell label="Feels like" value={`${weather.feelsLikeC}°`} className="pr-5" />
        <InfoCell label="Wind" value={`${weather.windKph} km/h`} className="px-5" />
        <InfoCell label="Humidity" value={`${weather.humidity}%`} className="pl-5" />
      </dl>
    </section>
  );
}

function RailPane({
  rail,
  settings,
}: {
  rail: RailData | null;
  settings: ScreenSettings | null;
}) {
  const rows = rail?.rows.slice(0, 6) ?? [];
  return (
    <section className="flex min-h-0 flex-col">
      <div className="flex items-center gap-3">
        <p className="text-[10px] font-medium uppercase tracking-[0.3em] text-neutral-400 dark:text-neutral-500">
          Departures · National Rail
        </p>
        {rail?.isDemo && <DemoChip />}
      </div>
      <p className="mt-2 text-[clamp(1.1rem,2vw,1.8rem)] font-light leading-none tracking-tight">
        {rail?.locationName ?? settings?.stationCrs ?? "—"}
      </p>
      {rows.length > 0 ? (
        <table className="mt-[2vh] w-full table-fixed border-collapse">
          <thead>
            <tr className="border-b border-neutral-200 text-left text-[9px] font-medium uppercase tracking-[0.24em] text-neutral-400 dark:border-neutral-800 dark:text-neutral-500">
              <th className="w-[18%] py-3">Time</th>
              <th>Destination</th>
              <th className="w-[12%] text-center">Plat</th>
              <th className="w-[24%] text-right">Expected</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800/50">
            {rows.map((row, i) => (
              <tr
                key={`${row.std}-${i}`}
                className={`text-[clamp(0.95rem,1.6vw,1.5rem)] font-light tabular-nums ${
                  row.cancelled ? "text-neutral-300 dark:text-neutral-600" : ""
                }`}
              >
                <td className="py-[1.4vh]">{row.std}</td>
                <td
                  className={`truncate tracking-tight ${
                    row.cancelled ? "line-through decoration-1" : ""
                  }`}
                >
                  {row.destination}
                </td>
                <td className="text-center text-neutral-400 dark:text-neutral-500">
                  {row.platform ?? "–"}
                </td>
                <td className="text-right">
                  {row.cancelled ? (
                    <span className="text-neutral-400 dark:text-neutral-500">
                      Cancelled
                    </span>
                  ) : row.etd.toLowerCase() === "on time" ? (
                    <span className="text-neutral-400 dark:text-neutral-500">
                      On time
                    </span>
                  ) : (
                    <span>{row.etd}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p className="mt-[3vh] text-[clamp(1.1rem,2vw,1.8rem)] font-extralight text-neutral-300 dark:text-neutral-600">
          No departures to show
        </p>
      )}
    </section>
  );
}

/**
 * Advanced theming's combined info board: weather and departures side by side,
 * with the workspace's chosen order, so a single screen carries the essentials.
 */
function BoardSlide({
  weather,
  rail,
  settings,
  theme,
}: {
  weather: WeatherData | null;
  rail: RailData | null;
  settings: ScreenSettings | null;
  theme: ScreenTheme | null;
}) {
  const showRail = Boolean(settings?.stationCrs);
  const weatherFirst = theme?.weatherSide !== "right";
  const panes = showRail
    ? weatherFirst
      ? [
          <WeatherPane key="weather" weather={weather} />,
          <RailPane key="rail" rail={rail} settings={settings} />,
        ]
      : [
          <RailPane key="rail" rail={rail} settings={settings} />,
          <WeatherPane key="weather" weather={weather} />,
        ]
    : [<WeatherPane key="weather" weather={weather} />];

  return (
    <div className="display-surface flex h-full w-full flex-col">
      <InfoHeader
        eyebrow="Information"
        title={weather?.label ?? settings?.weatherLabel ?? "—"}
        theme={theme}
      />
      <motion.div
        variants={BODY_VARIANTS}
        className={`grid min-h-0 flex-1 gap-x-[3vw] gap-y-[3vh] px-[6vw] py-[4vh] ${
          showRail ? "grid-cols-2" : "grid-cols-1"
        }`}
      >
        {panes}
      </motion.div>
      <SlideFooter screenLabel={settings?.screenLabel} theme={theme} />
    </div>
  );
}

function EmptySlide() {
  return (
    <motion.div
      variants={CHROME_VARIANTS}
      className="display-surface flex h-full w-full flex-col items-center justify-center px-8 text-center"
    >
      <p className="text-[11px] font-medium uppercase tracking-[0.35em] text-neutral-400 dark:text-neutral-500">
        Now playing
      </p>
      <motion.p
        variants={TITLE_VARIANTS}
        className="mt-6 text-[clamp(2.25rem,5vw,4.5rem)] font-extralight leading-none tracking-tight"
      >
        Nothing scheduled
      </motion.p>
      <p className="mt-8 max-w-md text-sm leading-6 text-neutral-400 dark:text-neutral-500">
        Sign in to the studio to upload your first advertisement — it will
        appear here in full-screen rotation.
      </p>
    </motion.div>
  );
}

function DemoChip() {
  return (
    <span className="rounded-full border border-neutral-300 px-3 py-1 text-[10px] font-medium uppercase tracking-[0.25em] text-neutral-400 dark:text-neutral-500">
      Demo data
    </span>
  );
}

function SlideFooter({
  screenLabel,
  theme,
}: {
  screenLabel?: string;
  theme: ScreenTheme | null;
}) {
  const showFooter = theme?.footer ?? true;
  const clockHere = theme?.clock === "footer";
  if (!showFooter && !clockHere) return null;
  return (
    <motion.footer
      variants={CHROME_VARIANTS}
      className="flex items-center justify-between gap-6 border-t border-neutral-200 px-[6vw] py-5 dark:border-neutral-800"
    >
      {showFooter ? (
        <div className="flex items-center gap-5">
          <Wordmark className="text-[11px]" />
          {screenLabel && screenLabel !== "KasaneLIVE" && (
            <span className="text-[11px] uppercase tracking-[0.25em] text-neutral-400 dark:text-neutral-500">
              {screenLabel}
            </span>
          )}
        </div>
      ) : (
        <span />
      )}
      <div className="flex items-center gap-6">
        {clockHere && (
          <Clock className="text-[clamp(1rem,1.8vw,1.6rem)] font-light text-neutral-400 dark:text-neutral-500" />
        )}
        {showFooter && (
          <DateLine className="text-[11px] uppercase tracking-[0.25em] text-neutral-400 dark:text-neutral-500" />
        )}
      </div>
    </motion.footer>
  );
}

/**
 * Shared header for the information screens. Placement comes from the
 * workspace theme: title left or centred, clock in the header or elsewhere.
 */
function InfoHeader({
  eyebrow,
  title,
  aside,
  theme,
}: {
  eyebrow: string;
  title: ReactNode;
  aside?: ReactNode;
  theme: ScreenTheme | null;
}) {
  const centered = theme?.headerAlign === "center";
  const clockInHeader = (theme?.clock ?? "header") === "header";
  return (
    <motion.header
      variants={CHROME_VARIANTS}
      className={`relative flex items-start border-b border-neutral-200 px-[6vw] pb-7 pt-[6vh] dark:border-neutral-800 ${
        centered ? "justify-center text-center" : "justify-between"
      }`}
    >
      <div className={centered ? "flex min-w-0 flex-col items-center" : "min-w-0"}>
        <p className="text-[11px] font-medium uppercase tracking-[0.35em] text-neutral-400 dark:text-neutral-500">
          {eyebrow}
        </p>
        <div
          className={`mt-3 flex items-center gap-4 ${centered ? "justify-center" : ""}`}
        >
          <motion.p
            variants={TITLE_VARIANTS}
            className="text-[clamp(1.5rem,3vw,2.75rem)] font-light leading-none tracking-tight"
          >
            {title}
          </motion.p>
          {aside}
        </div>
      </div>
      {clockInHeader && (
        <Clock
          className={
            centered
              ? "absolute right-[6vw] top-[6vh] text-[clamp(1.1rem,2vw,1.8rem)] font-light text-neutral-400 dark:text-neutral-500"
              : "text-[clamp(1.5rem,3vw,2.75rem)] font-light text-neutral-400 dark:text-neutral-500"
          }
        />
      )}
    </motion.header>
  );
}

function InfoCell({
  label,
  value,
  className,
}: {
  label: string;
  value: string;
  className?: string;
}) {
  return (
    <div className={className}>
      <dt className="text-[10px] font-medium uppercase tracking-[0.3em] text-neutral-400 dark:text-neutral-500">
        {label}
      </dt>
      <dd className="mt-2 text-[clamp(1.25rem,2.4vw,2.2rem)] font-light tabular-nums">
        {value}
      </dd>
    </div>
  );
}

function WeatherSlide({
  weather,
  settings,
  theme,
}: {
  weather: WeatherData | null;
  settings: ScreenSettings | null;
  theme: ScreenTheme | null;
}) {
  return (
    <div className="display-surface flex h-full w-full flex-col">
      <InfoHeader
        eyebrow="Weather"
        title={weather?.label ?? settings?.weatherLabel ?? "—"}
        theme={theme}
      />

      {weather ? (
        <motion.div
          variants={BODY_VARIANTS}
          className="flex flex-1 items-center px-[6vw]"
        >
          <div
            className={
              theme?.weatherAlign === "center" ? "w-full text-center" : "w-full"
            }
          >
            <div
              className={`flex flex-wrap items-end gap-x-[3vw] gap-y-6 ${
                theme?.weatherAlign === "center" ? "justify-center" : ""
              }`}
            >
              <p className="text-[clamp(9rem,24vw,24rem)] font-extralight leading-[0.85] tracking-[-0.06em] tabular-nums">
                {weather.tempC}°
              </p>
              <div className="pb-[2.5vh]">
                <p className="text-[clamp(1.4rem,3vw,2.6rem)] font-light leading-tight tracking-tight">
                  {weather.condition}
                </p>
                <p className="mt-3 text-[clamp(1rem,1.6vw,1.4rem)] font-light tabular-nums text-neutral-400 dark:text-neutral-500">
                  High {weather.highC}° · Low {weather.lowC}°
                </p>
              </div>
            </div>
            <dl
              className={`mt-[6vh] grid grid-cols-3 divide-x divide-neutral-200 border-t border-neutral-200 pt-8 dark:border-neutral-800 ${
                theme?.weatherAlign === "center" ? "text-center" : ""
              }`}
            >
              <InfoCell
                label="Feels like"
                value={`${weather.feelsLikeC}°`}
                className="pr-8"
              />
              <InfoCell
                label="Wind"
                value={`${weather.windKph} km/h`}
                className="px-8"
              />
              <InfoCell
                label="Humidity"
                value={`${weather.humidity}%`}
                className="pl-8"
              />
            </dl>
          </div>
        </motion.div>
      ) : (
        <motion.div
          variants={BODY_VARIANTS}
          className={`flex flex-1 items-center px-[6vw] ${
            theme?.weatherAlign === "center" ? "justify-center" : ""
          }`}
        >
          <p className="text-[clamp(3rem,8vw,7rem)] font-extralight text-neutral-300 dark:text-neutral-600">
            —
          </p>
        </motion.div>
      )}
      <SlideFooter screenLabel={settings?.screenLabel} theme={theme} />
    </div>
  );
}

function DeparturesSlide({
  rail,
  settings,
  theme,
}: {
  rail: RailData | null;
  settings: ScreenSettings | null;
  theme: ScreenTheme | null;
}) {
  const rows = rail?.rows.slice(0, 8) ?? [];
  return (
    <div className="display-surface flex h-full w-full flex-col">
      <InfoHeader
        eyebrow="Departures · National Rail"
        title={rail?.locationName ?? settings?.stationCrs ?? "—"}
        aside={rail?.isDemo ? <DemoChip /> : undefined}
        theme={theme}
      />

      <motion.div
        variants={BODY_VARIANTS}
        className="flex-1 overflow-hidden px-[6vw]"
      >
        {rows.length > 0 ? (
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-b border-neutral-200 dark:border-neutral-800 text-left text-[10px] font-medium uppercase tracking-[0.3em] text-neutral-400 dark:text-neutral-500">
                <th className="w-[14%] py-4">Time</th>
                <th>Destination</th>
                <th className="w-[12%] text-center">Plat</th>
                <th className="w-[24%] text-right">Expected</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800/50">
              {rows.map((row, i) => (
                <tr
                  key={`${row.std}-${i}`}
                  className={`text-[clamp(1.2rem,2.5vw,2.2rem)] font-light tabular-nums ${
                    row.cancelled ? "text-neutral-300 dark:text-neutral-600" : ""
                  }`}
                >
                  <td className="py-[1.9vh]">{row.std}</td>
                  <td
                    className={`tracking-tight ${
                      row.cancelled ? "line-through decoration-1" : ""
                    }`}
                  >
                    {row.destination}
                  </td>
                  <td className="text-center text-neutral-400 dark:text-neutral-500">
                    {row.platform ?? "–"}
                  </td>
                  <td className="text-right">
                    {row.cancelled ? (
                      <span className="text-neutral-400 dark:text-neutral-500">Cancelled</span>
                    ) : row.etd.toLowerCase() === "on time" ? (
                      <span className="text-neutral-400 dark:text-neutral-500">On time</span>
                    ) : (
                      <span>{row.etd}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="flex h-full items-center">
            <p className="text-[clamp(1.5rem,3vw,2.75rem)] font-extralight text-neutral-300 dark:text-neutral-600">
              No departures to show
            </p>
          </div>
        )}
      </motion.div>
      <SlideFooter screenLabel={settings?.screenLabel} theme={theme} />
    </div>
  );
}
