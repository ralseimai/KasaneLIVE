import { ArrowUpRight, Check, Copy, Download } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import { DrillPair, Mark, Wordmark } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { cn } from "@/lib/utils";

const COLORS = [
  {
    name: "Signal",
    hex: "#C8334F",
    role: "Primary. Buttons, links, LIVE, focus rings.",
    light: true,
  },
  {
    name: "Blush",
    hex: "#E87484",
    role: "Secondary. Dot, highlights, accents on dark.",
    light: false,
  },
  {
    name: "Burgundy",
    hex: "#7E2334",
    role: "Deep accent. Charts, pressed states, print.",
    light: true,
  },
  {
    name: "Ink",
    hex: "#0A0A0A",
    role: "Text and the logo tile. Not pure black.",
    light: true,
  },
  {
    name: "Paper",
    hex: "#FFFFFF",
    role: "Page background.",
    light: false,
  },
  {
    name: "Mist",
    hex: "#F4F4F5",
    role: "Subtle fills and dividers on light.",
    light: false,
  },
  {
    name: "Slate",
    hex: "#71717A",
    role: "Secondary text on light.",
    light: true,
  },
  {
    name: "Graphite",
    hex: "#262626",
    role: "Cards and dividers on dark.",
    light: true,
  },
];

const FILES = [
  ["logo/", "SVG marks, mono marks, wordmark, lockup and PNG exports"],
  ["color/", "palette.css and palette.json with hex, RGB and roles"],
  ["type/", "Archivo and Inter links plus the wordmark spec"],
  ["web/", "favicon.svg and a 1200 × 630 social card"],
  ["README.md", "File map, quick start and licence"],
  ["brand-guide.md", "Full guidelines: clear space, type, voice, do and do not"],
];

function DownloadButton({
  href,
  children,
  variant = "primary",
  download = true,
  className,
}: {
  href: string;
  children: ReactNode;
  variant?: "primary" | "secondary";
  download?: boolean;
  className?: string;
}) {
  return (
    <a
      href={href}
      {...(download ? { download: "" } : {})}
      className={cn(
        "inline-flex h-10 items-center gap-2 rounded-md px-4 text-sm font-medium transition-colors",
        variant === "primary"
          ? "bg-primary text-primary-foreground hover:bg-primary/90"
          : "border border-border hover:border-foreground/40",
        className,
      )}
    >
      {children}
    </a>
  );
}

function Section({
  id,
  eyebrow,
  title,
  intro,
  children,
}: {
  id: string;
  eyebrow: string;
  title: React.ReactNode;
  intro?: React.ReactNode;
  children: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-20 border-b border-border">
      <div className="mx-auto w-full max-w-5xl px-6 py-20">
        <p className="text-[11px] font-medium uppercase tracking-[0.4em] text-muted-foreground">
          {eyebrow}
        </p>
        <h2 className="mt-5 text-3xl font-extralight tracking-tight sm:text-4xl">
          {title}
        </h2>
        {intro ? (
          <p className="mt-5 max-w-xl text-sm leading-7 text-muted-foreground">
            {intro}
          </p>
        ) : null}
        <div className="mt-12">{children}</div>
      </div>
    </section>
  );
}

function AssetPanel({
  label,
  note,
  dark = false,
  src,
  alt,
  file,
  png,
}: {
  label: string;
  note: string;
  dark?: boolean;
  src: string;
  alt: string;
  file: string;
  png?: string;
}) {
  return (
    <div className="border border-border">
      <div
        className={cn(
          "flex h-44 items-center justify-center px-6",
          dark ? "bg-[#0A0A0A]" : "bg-white",
        )}
      >
        <img src={src} alt={alt} className="max-h-20 max-w-full" />
      </div>
      <div className="flex items-start justify-between gap-4 border-t border-border p-4">
        <div>
          <p className="text-sm font-medium">{label}</p>
          <p className="mt-1 text-xs text-muted-foreground">{note}</p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1 text-[11px] uppercase tracking-[0.15em]">
          <a
            href={file}
            download=""
            className="text-signal hover:underline"
          >
            SVG
          </a>
          {png ? (
            <a href={png} download="" className="text-signal hover:underline">
              PNG
            </a>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export default function Brand() {
  const [copied, setCopied] = useState<string | null>(null);

  async function copy(hex: string) {
    try {
      await navigator.clipboard.writeText(hex);
      setCopied(hex);
      window.setTimeout(() => setCopied(null), 1500);
    } catch {
      setCopied(null);
    }
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div
        aria-hidden
        className="h-1 w-full bg-gradient-to-r from-signal/70 via-blush to-signal/70"
      />

      <header className="sticky top-0 z-20 border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between px-6">
          <Link to="/" className="flex items-center gap-3">
            <Mark className="size-8" />
            <Wordmark className="text-sm" />
          </Link>
          <nav className="flex items-center gap-3">
            <Link
              to="/"
              className="hidden text-sm text-muted-foreground transition-colors hover:text-foreground sm:block"
            >
              Back to site
            </Link>
            <ThemeToggle />
            <DownloadButton
              href="/brand/kasanelive-brandkit.zip"
              className="h-9 px-4 text-[13px]"
            >
              <Download className="size-4" />
              Brand kit
            </DownloadButton>
          </nav>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-border">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-40 -top-48 size-[38rem] rounded-full bg-signal/5 blur-3xl"
        />
        <DrillPair className="pointer-events-none absolute right-0 top-10 hidden size-[22rem] -rotate-12 text-signal/10 lg:block" />
        <div className="relative mx-auto w-full max-w-5xl px-6 pb-20 pt-20 sm:pt-24">
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-[11px] font-medium uppercase tracking-[0.4em] text-muted-foreground">
              Brand kit · Version 1.0
            </p>
            <span className="rounded-full border border-signal/30 bg-signal/10 px-2 py-0.5 text-[10px] font-medium tracking-[0.2em] text-signal dark:border-blush/30 dark:bg-blush/10 dark:text-blush">
              0401
            </span>
          </div>
          <h1 className="mt-7 max-w-3xl text-[clamp(2.5rem,6vw,4.25rem)] font-extralight leading-[1.03] tracking-[-0.03em]">
            Everything you need
            <br />
            <span className="font-medium italic">to use KasaneLIVE.</span>
          </h1>
          <p className="mt-6 max-w-xl text-base leading-7 text-muted-foreground">
            Logos, colour, type and the rules that keep them together. Free to
            download and free to use for anyone writing about, linking to or
            building for KasaneLIVE.
          </p>
          <div className="mt-9 flex flex-wrap items-center gap-3">
            <DownloadButton href="/brand/kasanelive-brandkit.zip">
              <Download className="size-4" />
              Download the brand kit
            </DownloadButton>
            <a
              href="#logo"
              className="inline-flex h-10 items-center gap-1.5 rounded-md border border-border px-4 text-sm font-medium transition-colors hover:border-foreground/40"
            >
              Browse the files
              <ArrowUpRight className="size-4" />
            </a>
          </div>
          <dl className="mt-14 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-border pt-6 text-[11px] uppercase tracking-[0.25em] text-muted-foreground sm:grid-cols-4">
            <div>
              <dt className="text-muted-foreground/70">Formats</dt>
              <dd className="mt-1.5 text-foreground">SVG + PNG</dd>
            </div>
            <div>
              <dt className="text-muted-foreground/70">Includes</dt>
              <dd className="mt-1.5 text-foreground">Palette + type</dd>
            </div>
            <div>
              <dt className="text-muted-foreground/70">Guidelines</dt>
              <dd className="mt-1.5 text-foreground">19 files</dd>
            </div>
            <div>
              <dt className="text-muted-foreground/70">Licence</dt>
              <dd className="mt-1.5 text-foreground">Free with credit</dd>
            </div>
          </dl>
        </div>
      </section>

      {/* Logo */}
      <Section
        id="logo"
        eyebrow="Logo"
        title="The mark, the wordmark, the lockup."
        intro="The twin drills are the mark. KasaneLIVE is the wordmark. Together they are the lockup. Every file below is a vector, except the PNG exports for places that cannot take an SVG."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <AssetPanel
            label="Mark"
            note="App icon, avatar, any background."
            src="/brand/logo/kasanelive-mark.svg"
            alt="KasaneLIVE twin-drill mark on the near-black tile"
            file="/brand/logo/kasanelive-mark.svg"
            png="/brand/logo/kasanelive-mark-1024.png"
          />
          <AssetPanel
            label="Wordmark"
            note="Header and footer on light backgrounds."
            src="/brand/logo/kasanelive-wordmark.svg"
            alt="KasaneLIVE wordmark in ink and signal"
            file="/brand/logo/kasanelive-wordmark.svg"
            png="/brand/logo/kasanelive-wordmark-2400.png"
          />
          <AssetPanel
            label="Wordmark, light"
            note="Header and footer on dark backgrounds."
            dark
            src="/brand/logo/kasanelive-wordmark-light.svg"
            alt="KasaneLIVE wordmark in white and blush on black"
            file="/brand/logo/kasanelive-wordmark-light.svg"
          />
          <AssetPanel
            label="Lockup"
            note="Mark and wordmark with fixed spacing."
            src="/brand/logo/kasanelive-lockup.svg"
            alt="KasaneLIVE lockup: mark followed by the wordmark"
            file="/brand/logo/kasanelive-lockup.svg"
            png="/brand/logo/kasanelive-lockup-2400.png"
          />
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <div className="border border-border p-6">
            <p className="text-[11px] font-medium uppercase tracking-[0.3em] text-muted-foreground">
              Single colour
            </p>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              Use the drill-only marks for print, engraving or a very small size.
              They have no tile and no background.
            </p>
            <div className="mt-5 flex flex-wrap gap-4 text-[11px] uppercase tracking-[0.15em]">
              <a
                href="/brand/logo/kasanelive-mark-black.svg"
                download=""
                className="text-signal hover:underline"
              >
                Black mark
              </a>
              <a
                href="/brand/logo/kasanelive-mark-white.svg"
                download=""
                className="text-signal hover:underline"
              >
                White mark
              </a>
              <a
                href="/brand/logo/kasanelive-mark-512.png"
                download=""
                className="text-signal hover:underline"
              >
                512 PNG
              </a>
              <a
                href="/brand/logo/kasanelive-mark-256.png"
                download=""
                className="text-signal hover:underline"
              >
                256 PNG
              </a>
            </div>
          </div>
          <div className="border border-border p-6">
            <p className="text-[11px] font-medium uppercase tracking-[0.3em] text-muted-foreground">
              Lockup, light
            </p>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              The same lockup with a white wordmark, for dark panels, decks and
              social cards.
            </p>
            <div className="mt-5 flex flex-wrap gap-4 text-[11px] uppercase tracking-[0.15em]">
              <a
                href="/brand/logo/kasanelive-lockup-light.svg"
                download=""
                className="text-signal hover:underline"
              >
                SVG
              </a>
              <a
                href="/brand/web/og-card.png"
                download=""
                className="text-signal hover:underline"
              >
                Social card
              </a>
            </div>
          </div>
        </div>

        <figure className="mt-8 overflow-hidden border border-border">
          <img
            src="/brand/web/og-card.png"
            alt="KasaneLIVE social card: the lockup on a near-black background"
            className="w-full"
            loading="lazy"
          />
          <figcaption className="border-t border-border px-4 py-3 text-xs text-muted-foreground">
            1200 × 630 social card, included in the download.
          </figcaption>
        </figure>
      </Section>

      {/* Rules */}
      <Section
        id="rules"
        eyebrow="Clear space and size"
        title="Give the mark room."
        intro="The drills are thin, so they need space to read. Keep a clear margin of at least 25% of the mark's width on every side, and never shrink the mark below 24 px on screen or 8 mm in print."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col items-center justify-center border border-border p-8">
            <div className="border border-dashed border-signal/50 p-[18px]">
              <Mark className="size-[72px]" />
            </div>
            <p className="mt-6 text-center text-xs leading-6 text-muted-foreground">
              25% clear space · 72 px mark, 18 px margin
            </p>
          </div>
          <div className="flex flex-col items-center justify-center gap-6 border border-border p-8">
            <div className="flex items-end gap-8">
              <div className="flex flex-col items-center gap-3">
                <Mark className="size-24" />
                <span className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                  96 px
                </span>
              </div>
              <div className="flex flex-col items-center gap-3">
                <Mark className="size-6" />
                <span className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                  24 px
                </span>
              </div>
            </div>
            <p className="text-center text-xs leading-6 text-muted-foreground">
              24 px minimum. Below 32 px, use the mark alone.
            </p>
          </div>
        </div>
      </Section>

      {/* Colour */}
      <Section
        id="colour"
        eyebrow="Colour"
        title="One loud accent, everything else quiet."
        intro="Signal is the only colour that should shout. Blush supports it, Burgundy deepens it, and Ink and Paper do the rest. Click a swatch to copy its hex value."
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {COLORS.map((c) => (
            <button
              key={c.hex}
              type="button"
              onClick={() => copy(c.hex)}
              className="group overflow-hidden border border-border text-left"
              aria-label={`Copy ${c.name} ${c.hex}`}
            >
              <span
                className="flex h-24 items-end justify-between p-3"
                style={{ backgroundColor: c.hex }}
              >
                <span
                  className={cn(
                    "text-[10px] font-medium uppercase tracking-[0.2em]",
                    c.light ? "text-white/80" : "text-[#0A0A0A]/70",
                  )}
                >
                  {c.name}
                </span>
                <span
                  className={cn(
                    "opacity-60 transition-opacity sm:opacity-0 sm:group-hover:opacity-100",
                    c.light ? "text-white/80" : "text-[#0A0A0A]/70",
                  )}
                >
                  {copied === c.hex ? (
                    <Check className="size-3.5" />
                  ) : (
                    <Copy className="size-3.5" />
                  )}
                </span>
              </span>
              <span className="block px-3 py-3">
                <span className="block font-mono text-xs tabular-nums">
                  {copied === c.hex ? "Copied" : c.hex}
                </span>
                <span className="mt-1 block text-[11px] leading-5 text-muted-foreground">
                  {c.role}
                </span>
              </span>
            </button>
          ))}
        </div>

        <div className="mt-8 grid gap-4 border-t border-border pt-8 sm:grid-cols-3">
          {[
            ["White on Signal", "5.2:1 · AA"],
            ["Ink on Blush", "6.8:1 · AA"],
            ["White on Ink", "19.8:1 · AAA"],
          ].map(([pairing, ratio]) => (
            <div key={pairing} className="flex items-center gap-3">
              <span className="size-2 rounded-full bg-signal" />
              <span className="text-xs text-muted-foreground">{pairing}</span>
              <span className="ml-auto text-[10px] uppercase tracking-[0.15em] text-muted-foreground">
                {ratio}
              </span>
            </div>
          ))}
        </div>
        <p className="mt-6 max-w-2xl text-xs leading-6 text-muted-foreground">
          Never set white on Blush (2.9:1). Colour is an accent: Signal and
          Blush together should cover less than about 10% of a screen.
        </p>
      </Section>

      {/* Type */}
      <Section
        id="type"
        eyebrow="Typography"
        title="Archivo for display, Inter for everything else."
        intro="Archivo carries the headings and the wordmark. Inter carries the body and the interface. Both are free from Google Fonts."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="border border-border p-6">
            <div className="flex items-baseline justify-between">
              <p className="text-[11px] font-medium uppercase tracking-[0.3em] text-muted-foreground">
                Archivo
              </p>
              <span className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                Variable · Italic
              </span>
            </div>
            <p className="mt-6 font-display text-7xl font-extralight leading-none tracking-tight">
              Aa
            </p>
            <p className="mt-6 font-display text-2xl font-medium italic">
              Live signage,
              <br />
              quietly done.
            </p>
            <p className="mt-5 text-xs leading-6 text-muted-foreground">
              Headings 200–500, tracking −0.02em. Large numerals set tabular.
            </p>
          </div>
          <div className="border border-border p-6">
            <div className="flex items-baseline justify-between">
              <p className="text-[11px] font-medium uppercase tracking-[0.3em] text-muted-foreground">
                Inter
              </p>
              <span className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
                Variable
              </span>
            </div>
            <p className="mt-6 text-7xl font-extralight leading-none tracking-tight">
              Aa
            </p>
            <p className="mt-6 max-w-sm text-sm leading-6 text-muted-foreground">
              Weather and National Rail departures, shown after each pass of
              your advertising. Never louder than the content it serves.
            </p>
            <p className="mt-5 text-xs leading-6 text-muted-foreground">
              Body 16 px at 400, small text 14 px. Tracking −0.011em.
            </p>
          </div>
        </div>

        <div className="mt-8 border border-border">
          <div className="border-b border-border bg-white p-8">
            <Wordmark className="text-2xl text-[#0A0A0A]" />
          </div>
          <div className="p-6">
            <p className="text-[11px] font-medium uppercase tracking-[0.3em] text-muted-foreground">
              Wordmark specification
            </p>
            <dl className="mt-5 grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
              {[
                ["Typeface", "Archivo ExtraBold Italic"],
                ["Case", "Uppercase"],
                ["Tracking", "0.18em"],
                ["LIVE", "Signal on light, Blush on dark"],
                ["Dot", "Blush, 0.3em wide"],
                ["Files", "Outlined SVG, no font needed"],
              ].map(([k, v]) => (
                <div
                  key={k}
                  className="flex justify-between gap-4 border-b border-border pb-2"
                >
                  <dt className="text-muted-foreground">{k}</dt>
                  <dd className="text-right">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-5 text-xs leading-6 text-muted-foreground">
              Use the supplied artwork. Do not retype the wordmark or change the
              spacing.
            </p>
          </div>
        </div>
      </Section>

      {/* Do and do not */}
      <Section
        id="usage"
        eyebrow="Usage"
        title="Do this. Not that."
        intro="A short list that covers most requests. The brand guide in the download has the long version."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="border border-border p-6">
            <p className="text-[11px] font-medium uppercase tracking-[0.3em] text-signal dark:text-blush">
              Do
            </p>
            <ul className="mt-5 space-y-3 text-sm leading-6 text-muted-foreground">
              {[
                "Use the supplied SVG files at any size.",
                "Keep the mark square and the clear space empty.",
                "Write the name as KasaneLIVE, one word.",
                "Use Ink instead of pure black for text and the tile.",
                "Keep Signal and Blush to accents, under 10% of the surface.",
              ].map((item) => (
                <li key={item} className="flex gap-3">
                  <Check className="mt-1 size-3.5 shrink-0 text-signal dark:text-blush" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="border border-border p-6">
            <p className="text-[11px] font-medium uppercase tracking-[0.3em] text-muted-foreground">
              Do not
            </p>
            <ul className="mt-5 space-y-3 text-sm leading-6 text-muted-foreground">
              {[
                "Stretch, rotate, skew or outline the logo.",
                "Recolour the drills outside the palette.",
                "Add shadows, glows or gradients to the mark.",
                "Put the logo on a busy photo without a solid panel.",
                "Use the mark to imply that we endorse your product.",
              ].map((item) => (
                <li key={item} className="flex gap-3">
                  <span className="mt-[9px] size-1.5 shrink-0 rounded-full bg-muted-foreground/60" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Section>

      {/* Files */}
      <Section
        id="files"
        eyebrow="Download"
        title="What is in the kit."
        intro="One ZIP file with 19 files. The paths below match the folders inside it."
      >
        <div className="divide-y divide-border border-y border-border">
          {FILES.map(([path, note]) => (
            <div
              key={path}
              className="flex flex-col gap-1 py-4 sm:flex-row sm:items-baseline sm:gap-6"
            >
              <span className="w-40 shrink-0 font-mono text-xs text-foreground">
                {path}
              </span>
              <span className="text-sm text-muted-foreground">{note}</span>
            </div>
          ))}
        </div>
        <div className="mt-8 flex flex-wrap items-center gap-4">
          <DownloadButton href="/brand/kasanelive-brandkit.zip">
            <Download className="size-4" />
            Download the ZIP
          </DownloadButton>
          <a
            href="/brand/README.md"
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-10 items-center gap-1.5 text-sm font-medium text-signal hover:underline dark:text-blush"
          >
            Read the README
            <ArrowUpRight className="size-4" />
          </a>
          <a
            href="/brand/brand-guide.md"
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-10 items-center gap-1.5 text-sm font-medium text-signal hover:underline dark:text-blush"
          >
            Read the brand guide
            <ArrowUpRight className="size-4" />
          </a>
        </div>
        <p className="mt-8 max-w-2xl text-xs leading-7 text-muted-foreground">
          The name, wordmark and twin-drill mark are free to use to refer to
          KasaneLIVE. Do not use them to suggest that your own product or content
          is made or endorsed by KasaneLIVE. Archivo and Inter are licensed under
          the SIL Open Font License and are not included. Kasane Teto is a
          character created by TWIN-DRILLS; this kit does not license the
          character.
        </p>
      </Section>

      <footer className="border-t border-border">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-4 px-6 py-10 text-[11px] uppercase tracking-[0.25em] text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <span className="flex items-center gap-3">
            <Mark className="size-5" />
            Kasane<span className="font-light">LIVE</span>
            <span className="text-signal">0401</span>
          </span>
          <span className="flex items-center gap-5">
            <Link to="/" className="transition-colors hover:text-foreground">
              Home
            </Link>
            <a
              href="/brand/kasanelive-brandkit.zip"
              download=""
              className="transition-colors hover:text-foreground"
            >
              Download
            </a>
          </span>
        </div>
      </footer>
    </div>
  );
}
