import { motion } from "framer-motion";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { Link } from "react-router";
import { InstallButton } from "@/components/InstallButton";
import { DrillPair, Mark, Wordmark } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useAuth } from "@/hooks/use-auth";
import { useEffect, useState } from "react";

const fadeUp = {
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
};

function LiveClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  const ss = String(now.getSeconds()).padStart(2, "0");
  return (
    <span className="tabular-nums tracking-[0.2em]">
      {hh}:{mm}
      <span className="text-neutral-300 dark:text-neutral-600">:{ss}</span>
    </span>
  );
}

export default function Landing() {
  const { isLoading, isAuthenticated } = useAuth();

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.5 }}
      className="flex min-h-screen flex-col bg-background text-neutral-950 dark:text-neutral-100"
    >
      {/* Twin-drill brand stripe */}
      <div
        aria-hidden
        className="h-1 w-full bg-gradient-to-r from-signal/70 via-blush to-signal/70"
      />

      {/* Nav */}
      <header className="border-b border-border">
        <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between px-6">
          <Link to="/" className="flex items-center gap-3">
            <Mark className="size-8" />
            <Wordmark className="text-sm" />
          </Link>
          <nav className="flex items-center gap-4 text-sm sm:gap-6">
            <InstallButton />
            <ThemeToggle />
            <Link
              to="/brand"
              className="hidden text-muted-foreground transition-colors hover:text-foreground sm:block"
            >
              Brand
            </Link>
            <a
              href="#how"
              className="hidden text-muted-foreground transition-colors hover:text-foreground sm:block"
            >
              How it works
            </a>
            <a
              href="#info"
              className="hidden text-muted-foreground transition-colors hover:text-foreground sm:block"
            >
              Live info
            </a>
            <Link
              to="/admin"
              className="inline-flex h-9 items-center rounded-md bg-primary px-4 text-[13px] font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              {isLoading || isAuthenticated ? "Open studio" : "Sign in"}
            </Link>
          </nav>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-border">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-40 -top-48 size-[38rem] rounded-full bg-signal/5 blur-3xl"
        />
        <DrillPair className="pointer-events-none absolute right-0 top-16 hidden size-[24rem] -rotate-12 text-signal/10 lg:block" />
        <div className="relative mx-auto w-full max-w-5xl px-6 pb-28 pt-24 sm:pb-36 sm:pt-32">
          <motion.div
            {...fadeUp}
            transition={{ duration: 0.6, ease: "easeOut" }}
            className="flex flex-wrap items-center gap-3"
          >
            <p className="text-[11px] font-medium uppercase tracking-[0.4em] text-neutral-400 dark:text-neutral-500">
              Live signage, quietly done
            </p>
            <span className="rounded-full border border-signal/30 bg-signal/10 px-2 py-0.5 text-[10px] font-medium tracking-[0.2em] text-signal dark:border-blush/30 dark:bg-blush/10 dark:text-blush">
              0401
            </span>
          </motion.div>
          <motion.h1
            {...fadeUp}
            transition={{ duration: 0.6, delay: 0.08, ease: "easeOut" }}
            className="mt-8 max-w-3xl text-[clamp(2.75rem,7vw,5.5rem)] font-extralight leading-[1.02] tracking-[-0.03em]"
          >
            Free, Web-based
            <br />
            <span className="font-medium italic">Digital Signage</span>
            <br />
            <span className="text-neutral-400 dark:text-neutral-500">
              (for the rest of us!)
            </span>
          </motion.h1>
          <motion.p
            {...fadeUp}
            transition={{ duration: 0.6, delay: 0.16, ease: "easeOut" }}
            className="mt-8 max-w-xl text-base leading-7 text-muted-foreground"
          >
            KasaneLIVE rotates your uploaded advertisements across the whole
            screen, then slips in precise, timely information after each pass:
            current weather and National Rail departures —
            <span className="font-medium text-neutral-950 dark:text-neutral-100"> never louder
            than the content it serves.</span>
          </motion.p>
          <motion.div
            {...fadeUp}
            transition={{ duration: 0.6, delay: 0.24, ease: "easeOut" }}
            className="mt-12 flex flex-wrap items-center gap-4"
          >
            <Link
              to="/admin"
              className="inline-flex h-11 items-center gap-2 rounded-md bg-primary px-6 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              Start broadcasting
              <ArrowRight className="size-4 text-signal" />
            </Link>
            <a
              href="/display"
              className="inline-flex h-11 items-center gap-1.5 rounded-md border border-neutral-300 dark:border-neutral-700 px-6 text-sm font-medium transition-colors hover:border-neutral-950 dark:border-border dark:hover:border-neutral-100"
            >
              View a display
              <ArrowUpRight className="size-4" />
            </a>
          </motion.div>
          <motion.div
            {...fadeUp}
            transition={{ duration: 0.6, delay: 0.32, ease: "easeOut" }}
            className="mt-24 flex items-center gap-6 border-t border-border pt-6 text-[11px] uppercase tracking-[0.3em] text-neutral-400 dark:text-neutral-500"
          >
            <span>Local time</span>
            <span className="text-neutral-950 dark:text-neutral-100">
              <LiveClock />
            </span>
            <span className="ml-auto hidden sm:block">
              Weather · Open-Meteo
            </span>
            <span className="hidden sm:block">Rail · National Rail Enquiries</span>
          </motion.div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="border-b border-border">
        <div className="mx-auto w-full max-w-5xl px-6 py-24">
          <p className="text-[11px] font-medium uppercase tracking-[0.4em] text-neutral-400 dark:text-neutral-500">
            How it works
          </p>
          <div className="mt-14 grid grid-cols-1 gap-x-12 gap-y-12 sm:grid-cols-3">
            {[
              {
                n: "01",
                t: "Upload",
                d: "Drag in advertisement images. Each one plays edge-to-edge for as long as you set, in the order you choose.",
              },
              {
                n: "02",
                t: "Configure",
                d: "Pick your rail station and weather location. Timings, labels and the rotation order are yours to tune.",
              },
              {
                n: "03",
                t: "Pair",
                d: "Open the display URL on any screen, enter the pairing code once, and go full-screen. It keeps itself updated.",
              },
            ].map((s, i) => (
              <motion.div
                key={s.n}
                {...fadeUp}
                transition={{ duration: 0.6, delay: 0.1 + i * 0.08, ease: "easeOut" }}
                className="border-t border-neutral-950 dark:border-border pt-6"
              >
                <p className="text-[11px] font-medium tracking-[0.3em] text-neutral-400 dark:text-neutral-500">
                  {s.n}
                </p>
                <h3 className="mt-4 text-lg font-medium tracking-tight">{s.t}</h3>
                <p className="mt-3 text-sm leading-6 text-muted-foreground">{s.d}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Live info preview */}
      <section id="info" className="border-b border-border">
        <div className="mx-auto grid w-full max-w-5xl grid-cols-1 gap-12 px-6 py-24 lg:grid-cols-2 lg:gap-16">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.4em] text-neutral-400 dark:text-neutral-500">
              Between the adverts
            </p>
            <h2 className="mt-6 text-3xl font-extralight leading-tight tracking-tight sm:text-4xl">
              Information that earns
              <br />
              its screen time.
            </h2>
            <p className="mt-6 max-w-md text-sm leading-7 text-muted-foreground">
              Slides are composed with restraint: generous margins, hairline
              dividers and oversized numerals — legible from across the room,
              never competing with your advertising.
            </p>
            <ul className="mt-10 divide-y divide-border border-y border-border text-sm">
              {[
                "Current conditions, feels-like, wind and humidity",
                "Today's high and low, refreshed every five minutes",
                "National Rail departures with platform and delay status",
                "A quiet clock and date on every information slide",
              ].map((f) => (
                <li key={f} className="py-3.5 text-neutral-600 dark:text-neutral-400">
                  {f}
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-col justify-center gap-8">
            <motion.div
              {...fadeUp}
              transition={{ duration: 0.6, ease: "easeOut" }}
              className="border border-border p-8"
            >
              <p className="text-[10px] font-medium uppercase tracking-[0.3em] text-neutral-400 dark:text-neutral-500">
                Weather — London
              </p>
              <div className="mt-6 flex items-end justify-between">
                <p className="text-7xl font-extralight leading-none tracking-[-0.05em] tabular-nums">
                  14°
                </p>
                <div className="pb-1 text-right">
                  <p className="text-base font-light">Partly cloudy</p>
                  <p className="mt-1 text-xs tabular-nums text-neutral-400 dark:text-neutral-500">
                    High 17° · Low 9°
                  </p>
                </div>
              </div>
              <div className="mt-8 grid grid-cols-3 divide-x divide-border border-t border-border pt-5 text-xs tabular-nums text-muted-foreground">
                <span>Feels 12°</span>
                <span className="text-center">Wind 18 km/h</span>
                <span className="text-right">Humidity 64%</span>
              </div>
            </motion.div>

            <motion.div
              {...fadeUp}
              transition={{ duration: 0.6, delay: 0.1, ease: "easeOut" }}
              className="border border-border p-8"
            >
              <div className="flex items-baseline justify-between">
                <p className="text-[10px] font-medium uppercase tracking-[0.3em] text-neutral-400 dark:text-neutral-500">
                  Departures — PAD
                </p>
                <span className="rounded-full border border-neutral-300 dark:border-neutral-700 px-2.5 py-0.5 text-[9px] uppercase tracking-[0.2em] text-neutral-400 dark:text-neutral-500">
                  Demo data
                </span>
              </div>
              <table className="mt-6 w-full text-sm tabular-nums">
                <tbody className="divide-y divide-neutral-100">
                  {[
                    ["14:12", "Bristol Temple Meads", "3", "On time"],
                    ["14:19", "Oxford", "1", "+3"],
                    ["14:26", "Cardiff Central", "6", "On time"],
                  ].map(([t, d, p, e]) => (
                    <tr key={t}>
                      <td className="py-3 text-muted-foreground">{t}</td>
                      <td className="py-3 font-light">{d}</td>
                      <td className="py-3 text-center text-neutral-400 dark:text-neutral-500">{p}</td>
                      <td
                        className={`py-3 text-right ${
                          e === "On time" ? "text-neutral-400 dark:text-neutral-500" : "text-neutral-950 dark:text-neutral-100"
                        }`}
                      >
                        {e}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Closing CTA */}
      <section>
        <div className="mx-auto w-full max-w-5xl px-6 py-28 text-center">
          <motion.h2
            {...fadeUp}
            transition={{ duration: 0.6, ease: "easeOut" }}
            className="text-3xl font-extralight tracking-tight sm:text-4xl"
          >
            Put something worth watching
            <br />
            <span className="text-neutral-400 dark:text-neutral-500">on the wall.</span>
          </motion.h2>
          <motion.div
            {...fadeUp}
            transition={{ duration: 0.6, delay: 0.1, ease: "easeOut" }}
            className="mt-10 flex flex-wrap items-center justify-center gap-4"
          >
            <Link
              to="/admin"
              className="inline-flex h-11 items-center gap-2 rounded-md bg-primary px-6 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              Open the studio
              <ArrowRight className="size-4" />
            </Link>
            <a
              href="/display"
              className="inline-flex h-11 items-center rounded-md border border-neutral-300 dark:border-neutral-700 px-6 text-sm font-medium transition-colors hover:border-neutral-950 dark:border-border dark:hover:border-neutral-100"
            >
              Preview a screen
            </a>
          </motion.div>
        </div>
      </section>

      <div className="flex-1" />
      <footer className="border-t border-border">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-2 px-6 py-8 text-[11px] uppercase tracking-[0.25em] text-neutral-400 dark:text-neutral-500 sm:flex-row sm:items-center sm:justify-between">
          <span className="flex items-center gap-3">
            Kasane<span className="font-light">LIVE</span>
            <span className="text-signal">0401</span>
          </span>
          <span className="flex items-center gap-5">
            <span className="flex items-center gap-2">
              <span className="size-1.5 rounded-full bg-signal" />
              Minimal signage · Full attention
            </span>
            <Link
              to="/brand"
              className="transition-colors hover:text-foreground"
            >
              Brand kit
            </Link>
          </span>
        </div>
      </footer>
    </motion.div>
  );
}
