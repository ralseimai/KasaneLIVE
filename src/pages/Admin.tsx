import { useAction, useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import {
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Loader2,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  Type,
  UserPlus,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { faceRule } from "@/components/BrandFonts";
import {
  dateToMidnight,
  hasSchedule,
  isWithinSchedule,
  timeToMinutes,
  toDateInput,
  minutesToTime,
} from "@/lib/schedule";
import {
  setActiveWorkspaceId,
  useActiveWorkspaceId,
} from "@/lib/workspace";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Mark, Wordmark } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { useAuth } from "@/hooks/use-auth";

type Ad = FunctionReturnType<typeof api.ads.listAds>[number];

type Workspace = FunctionReturnType<typeof api.workspaces.listMine>[number];

type WorkspaceArgs = { workspaceId: Id<"workspaces"> } | "skip";

function toLocalInput(ms: number | undefined | null): string {
  if (!ms) return "";
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

type SettingsDoc = FunctionReturnType<typeof api.settings.getSettings>;

function SectionHeading({
  index,
  title,
  description,
}: {
  index: string;
  title: string;
  description?: string;
}) {
  return (
    <div className="mb-8 border-b border-border pb-5">
      <p className="text-[11px] font-medium uppercase tracking-[0.3em] text-neutral-400 dark:text-neutral-500">
        {index}
      </p>
      <h2 className="mt-2 text-xl font-medium tracking-tight">{title}</h2>
      {description && (
        <p className="mt-1.5 text-sm text-muted-foreground">{description}</p>
      )}
    </div>
  );
}

export default function Admin() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const workspaces = useQuery(api.workspaces.listMine);
  const ensureDefault = useMutation(api.workspaces.ensureDefault);
  const ensureSettings = useMutation(api.settings.ensureSettings);
  const joinWithCode = useMutation(api.workspaces.joinWithCode);
  const activeId = useActiveWorkspaceId();

  // First visit: everyone gets a workspace (this also claims any content
  // uploaded before workspaces existed, so existing screens keep playing).
  useEffect(() => {
    if (workspaces !== undefined && workspaces.length === 0)
      void ensureDefault({}).catch(() =>
        toast.error("Could not set up your workspace."),
      );
  }, [workspaces, ensureDefault]);

  // Resolve the workspace to manage: the switched-to one if still valid,
  // otherwise the caller's first workspace. Deliberately not written back to
  // the store — a just-created or just-joined workspace may be missing from
  // the list for a moment, and overwriting the stored id would lose it.
  const storedValid =
    activeId !== null && workspaces?.some((w) => w._id === activeId) === true;
  const currentId = (storedValid
    ? (activeId as Id<"workspaces">)
    : workspaces?.[0]?._id ?? null) as Id<"workspaces"> | null;

  const ads = useQuery(
    api.ads.listAds,
    currentId ? { workspaceId: currentId } : "skip",
  );
  const settings = useQuery(
    api.settings.getSettings,
    currentId ? { workspaceId: currentId } : "skip",
  );

  useEffect(() => {
    if (currentId && settings === null)
      void ensureSettings({ workspaceId: currentId }).catch(() =>
        toast.error("Could not initialise workspace settings."),
      );
  }, [currentId, settings, ensureSettings]);

  // Redeem an invite link (/admin?invite=CODE) exactly once per visit.
  const inviteHandled = useRef(false);
  useEffect(() => {
    const code = params.get("invite");
    if (!code || inviteHandled.current) return;
    inviteHandled.current = true;
    void joinWithCode({ code })
      .then((r) => {
        setActiveWorkspaceId(r.workspaceId);
        toast.success(`Joined “${r.name}”.`);
      })
      .catch((err) =>
        toast.error(
          err instanceof Error ? err.message : "Could not join that workspace.",
        ),
      )
      .finally(() => {
        params.delete("invite");
        setParams(params, { replace: true });
      });
  }, [params, setParams, joinWithCode]);

  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border">
        <div className="mx-auto flex h-16 w-full max-w-4xl items-center justify-between px-6">
          <Link to="/" className="flex items-center gap-3">
            <Mark className="size-8" />
            <Wordmark className="text-sm" />
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Button asChild variant="outline" className="h-9">
              <a href="/display" target="_blank" rel="noreferrer">
                Open display
                <ExternalLink className="ml-1 size-3.5 text-signal" />
              </a>
            </Button>
            <AccountDialog
              email={user?.email ?? null}
              name={user?.name ?? null}
              onSignOut={() => {
                void signOut().then(() => navigate("/"));
              }}
            />
          </div>
        </div>
      </header>

      <div className="mx-auto w-full max-w-4xl px-6 py-14">
        <div className="mb-8">
          <p className="text-[11px] font-medium uppercase tracking-[0.35em] text-neutral-400 dark:text-neutral-500">
            Studio
          </p>
          <h1 className="mt-3 text-4xl font-extralight tracking-tight">
            Manage the screen
          </h1>
        </div>

        <WorkspaceBar workspaces={workspaces} currentId={currentId} />

        <AdsSection ads={ads} workspaceId={currentId} />
        <NoticesSection workspaceId={currentId} />
        <FontsSection workspaceId={currentId} />
        <TeamSection workspaceId={currentId} />
        <SettingsSection settings={settings ?? null} workspaceId={currentId} />
        <AdventSection workspaceId={currentId} />
        <ThemeSection workspaceId={currentId} />
      </div>

      <footer className="border-t border-border px-6 py-8">
        <p className="mx-auto max-w-4xl text-[11px] uppercase tracking-[0.25em] text-neutral-400 dark:text-neutral-500">
          Weather by Open-Meteo · Departures by National Rail Enquiries
        </p>
      </footer>
    </main>
  );
}

/** Workspace switcher + create/join actions, shown above the studio. */
function WorkspaceBar({
  workspaces,
  currentId,
}: {
  workspaces: Workspace[] | undefined;
  currentId: Id<"workspaces"> | null;
}) {
  const createWorkspace = useMutation(api.workspaces.createWorkspace);
  const joinWithCode = useMutation(api.workspaces.joinWithCode);
  const [dialog, setDialog] = useState<null | "create" | "join">(null);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const current = workspaces?.find((w) => w._id === currentId);

  const close = () => {
    setDialog(null);
    setName("");
    setCode("");
  };

  const submit = async () => {
    setBusy(true);
    try {
      if (dialog === "create") {
        const id = await createWorkspace({ name });
        setActiveWorkspaceId(id);
        toast.success("Workspace created.");
      } else {
        const r = await joinWithCode({ code });
        setActiveWorkspaceId(r.workspaceId);
        toast.success(`Joined “${r.name}”.`);
      }
      close();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "That didn't work — try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mb-10 flex flex-wrap items-center gap-3">
      <Select
        value={currentId ?? ""}
        onValueChange={(v) => setActiveWorkspaceId(v)}
      >
        <SelectTrigger className="h-10 w-64" aria-label="Active workspace">
          <SelectValue
            placeholder={
              workspaces === undefined ? "Loading…" : "Select workspace"
            }
          />
        </SelectTrigger>
        <SelectContent>
          {(workspaces ?? []).map((w) => (
            <SelectItem key={w._id} value={w._id}>
              <span className="flex items-center justify-between gap-3">
                <span className="truncate">{w.name}</span>
                <span className="text-[10px] uppercase tracking-[0.2em] text-neutral-400 dark:text-neutral-500">
                  {w.role}
                </span>
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Button
        variant="outline"
        className="h-10"
        onClick={() => setDialog("create")}
      >
        <Plus className="size-4" />
        New workspace
      </Button>
      <Button
        variant="outline"
        className="h-10"
        onClick={() => setDialog("join")}
      >
        <UserPlus className="size-4" />
        Join with invite
      </Button>

      {current && (
        <span className="ml-auto text-xs text-neutral-400 dark:text-neutral-500">
          You are {current.role === "owner" ? "the owner of" : "a member of"} “
          {current.name}”
        </span>
      )}

      <Dialog open={dialog !== null} onOpenChange={(o) => !o && close()}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>
              {dialog === "create" ? "New workspace" : "Join a workspace"}
            </DialogTitle>
            <DialogDescription>
              {dialog === "create"
                ? "Each workspace manages its own display, adverts, notices and team."
                : "Enter the invite code (or open the invite link) someone shared with you."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            {dialog === "create" ? (
              <>
                <Label htmlFor="ws-name">Workspace name</Label>
                <Input
                  id="ws-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={60}
                  placeholder="e.g. Reception screen"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !busy && name.trim()) void submit();
                  }}
                />
              </>
            ) : (
              <>
                <Label htmlFor="ws-code">Invite code</Label>
                <Input
                  id="ws-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  maxLength={8}
                  placeholder="········"
                  autoFocus
                  className="font-mono uppercase tracking-[0.3em]"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !busy && code.trim()) void submit();
                  }}
                />
              </>
            )}
          </div>
          <DialogFooter className="gap-2">
            <Button variant="ghost" className="text-muted-foreground" onClick={close}>
              Cancel
            </Button>
            <Button
              className="bg-signal text-white hover:bg-signal/85"
              disabled={busy || (dialog === "create" ? !name.trim() : !code.trim())}
              onClick={() => void submit()}
            >
              {busy && <Loader2 className="size-4 animate-spin" />}
              {dialog === "create" ? "Create" : "Join"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function AccountDialog({
  email,
  name,
  onSignOut,
}: {
  email: string | null;
  name: string | null;
  onSignOut: () => void;
}) {
  const updateUser = useMutation(api.users.updateName);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draftName, setDraftName] = useState(name ?? "");

  const initial = (name || email || "?").trim().charAt(0).toUpperCase();

  const save = async () => {
    setSaving(true);
    try {
      await updateUser({ name: draftName });
      toast.success("Name updated.");
      setOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update name.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="icon" className="h-9 w-9" aria-label="Account">
          <span className="text-xs font-semibold">{initial}</span>
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-sm" key={`account-${name ?? ""}`}>
        <DialogHeader>
          <DialogTitle>Account</DialogTitle>
          <DialogDescription>
            Signed in as {email ?? "an unknown address"}.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2 py-2">
          <Label htmlFor="account-name">Display name</Label>
          <Input
            id="account-name"
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            maxLength={60}
            placeholder="e.g. Thomas"
            onKeyDown={(e) => {
              if (e.key === "Enter" && !saving) void save();
            }}
          />
        </div>
        <DialogFooter className="gap-2">
          <Button
            variant="ghost"
            className="text-muted-foreground"
            onClick={() => {
              setOpen(false);
              onSignOut();
            }}
          >
            <LogOut className="size-4" />
            Sign out
          </Button>
          <Button
            className="bg-signal text-white hover:bg-signal/85"
            disabled={saving}
            onClick={() => void save()}
          >
            {saving && <Loader2 className="size-4 animate-spin" />}
            Save name
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function AdsSection({
  ads,
  workspaceId,
}: {
  ads: Ad[] | undefined;
  workspaceId: Id<"workspaces"> | null;
}) {
  const generateUploadUrl = useMutation(api.ads.generateUploadUrl);
  const createAd = useMutation(api.ads.createAd);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    if (!workspaceId) {
      toast.error("Choose or create a workspace first.");
      return;
    }
    const images = Array.from(files).filter((f) =>
      f.type.startsWith("image/"),
    );
    if (images.length === 0) {
      toast.error("Only image files can be used as advertisements.");
      return;
    }
    setUploading(true);
    try {
      for (const file of images) {
        if (file.size > 20 * 1024 * 1024) {
          toast.error(`${file.name} is over the 20 MB limit.`);
          continue;
        }
        const uploadUrl = await generateUploadUrl({});
        const res = await fetch(uploadUrl, {
          method: "POST",
          headers: { "Content-Type": file.type },
          body: file,
        });
        if (!res.ok) throw new Error(`Upload failed (${res.status})`);
        const { storageId } = await res.json();
        const title =
          file.name.replace(/\.[^.]+$/, "").slice(0, 60) || "Untitled";
        await createAd({
          workspaceId,
          storageId,
          title,
          mimeType: file.type,
          sizeBytes: file.size,
        });
        toast.success(`Added “${title}” to the rotation.`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <section className="mb-20">
      <SectionHeading
        index="01"
        title="Advertisements"
        description="Uploaded images play full-screen in this order. Each can be limited to a date range and a daily time window. Weather and departures appear once the whole set has played, then the rotation repeats."
      />

      <label
        className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-md border border-dashed px-6 py-12 text-center transition-colors ${
          dragging
            ? "border-neutral-950 bg-neutral-50 dark:bg-neutral-900/50"
            : "border-border hover:border-neutral-400 hover:bg-neutral-50 dark:bg-neutral-900/50"
        }`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void handleFiles(e.dataTransfer.files);
        }}
      >
        <input
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          disabled={uploading}
          onChange={(e) => {
            void handleFiles(e.target.files);
            e.target.value = "";
          }}
        />
        {uploading ? (
          <Loader2 className="size-5 animate-spin text-neutral-400 dark:text-neutral-500" />
        ) : (
          <Plus className="size-5 text-neutral-400 dark:text-neutral-500" />
        )}
        <span className="text-sm font-medium">
          {uploading ? "Uploading…" : "Drop images here, or click to browse"}
        </span>
        <span className="text-xs text-neutral-400 dark:text-neutral-500">
          PNG, JPG, WebP or GIF · up to 20 MB each
        </span>
      </label>

      {ads === undefined ? (
        <p className="mt-10 text-sm text-neutral-400 dark:text-neutral-500">Loading advertisements…</p>
      ) : ads.length === 0 ? (
        <p className="mt-10 text-sm text-neutral-400 dark:text-neutral-500">
          Nothing uploaded yet — the screen will show only weather and
          departures until you add advertisements.
        </p>
      ) : (
        <ul className="mt-10">
          {ads.map((ad, i) => (
            <AdRow
              key={`${ad._id}:${ad.title}:${ad.durationSec}:${ad.active}`}
              ad={ad}
              isFirst={i === 0}
              isLast={i === ads.length - 1}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function AdRow({
  ad,
  isFirst,
  isLast,
}: {
  ad: Ad;
  isFirst: boolean;
  isLast: boolean;
}) {
  const updateAd = useMutation(api.ads.updateAd);
  const moveAd = useMutation(api.ads.moveAd);
  const deleteAd = useMutation(api.ads.deleteAd);
  const [title, setTitle] = useState(ad.title);
  const [duration, setDuration] = useState(String(ad.durationSec));
  const [startDate, setStartDate] = useState(toDateInput(ad.scheduleStart));
  const [endDate, setEndDate] = useState(toDateInput(ad.scheduleEnd));
  const [startTime, setStartTime] = useState(minutesToTime(ad.timeStart));
  const [endTime, setEndTime] = useState(minutesToTime(ad.timeEnd));

  /** Dates limit which days play; times limit the hours within those days. */
  const commitSchedule = (
    rawStartDate: string,
    rawEndDate: string,
    rawStartTime: string,
    rawEndTime: string,
  ) => {
    const s = dateToMidnight(rawStartDate);
    const e = dateToMidnight(rawEndDate);
    const ts = timeToMinutes(rawStartTime);
    const te = timeToMinutes(rawEndTime);
    const reset = () => {
      setStartDate(toDateInput(ad.scheduleStart));
      setEndDate(toDateInput(ad.scheduleEnd));
      setStartTime(minutesToTime(ad.timeStart));
      setEndTime(minutesToTime(ad.timeEnd));
    };
    if ((rawStartDate && s === undefined) || (rawEndDate && e === undefined)) {
      toast.error("Dates must be valid.");
      reset();
      return;
    }
    if ((rawStartTime && ts === undefined) || (rawEndTime && te === undefined)) {
      toast.error("Times must be valid.");
      reset();
      return;
    }
    if (s !== undefined && e !== undefined && s > e) {
      toast.error("The start date must be on or before the end date.");
      reset();
      return;
    }
    const clear = s === undefined && e === undefined && ts === undefined && te === undefined;
    void updateAd({
      id: ad._id,
      scheduleStart: s,
      scheduleEnd: e,
      timeStart: ts,
      timeEnd: te,
      clearSchedule: clear,
    })
      .then(() => toast.success("Schedule saved."))
      .catch((err) => {
        toast.error(err instanceof Error ? err.message : "Could not save schedule.");
        reset();
      });
  };

  const commitTitle = () => {
    const t = title.trim().slice(0, 80);
    if (t && t !== ad.title)
      void updateAd({ id: ad._id, title: t }).catch(() =>
        toast.error("Could not rename that advertisement."),
      );
    else setTitle(ad.title);
  };

  const commitDuration = () => {
    const n = Math.round(Number(duration));
    if (Number.isFinite(n) && n !== ad.durationSec) {
      void updateAd({ id: ad._id, durationSec: n }).catch(() =>
        toast.error("Could not update the duration."),
      );
    } else setDuration(String(ad.durationSec));
  };

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-border py-4 first:border-t">
      {ad.url ? (
        <img
          src={ad.url}
          alt={ad.title}
          className="h-14 w-20 shrink-0 rounded-sm border border-border object-cover"
        />
      ) : (
        <div className="h-14 w-20 shrink-0 rounded-sm border border-border bg-neutral-100" />
      )}

      <Input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        onBlur={commitTitle}
        className="h-9 min-w-40 flex-1 border-transparent bg-transparent px-2 shadow-none hover:border-border focus-visible:bg-white"
      />

      <div className="flex items-center gap-2">
        <Input
          type="number"
          min={3}
          max={3600}
          value={duration}
          onChange={(e) => setDuration(e.target.value)}
          onBlur={commitDuration}
          className="h-9 w-16 pr-1 text-center tabular-nums"
        />
        <span className="w-10 text-xs text-neutral-400 dark:text-neutral-500">sec</span>
      </div>

      <div className="flex items-center gap-1.5" title="Days this advert plays">
        <Input
          type="date"
          value={startDate}
          onChange={(e) => {
            setStartDate(e.target.value);
            commitSchedule(e.target.value, endDate, startTime, endTime);
          }}
          className="h-9 w-[8.5rem] px-2 text-xs tabular-nums"
          aria-label="Scheduled start date"
        />
        <span className="text-xs text-neutral-400 dark:text-neutral-500">→</span>
        <Input
          type="date"
          value={endDate}
          onChange={(e) => {
            setEndDate(e.target.value);
            commitSchedule(startDate, e.target.value, startTime, endTime);
          }}
          className="h-9 w-[8.5rem] px-2 text-xs tabular-nums"
          aria-label="Scheduled end date"
        />
      </div>

      <div className="flex items-center gap-1.5" title="Hours within those days">
        <Input
          type="time"
          value={startTime}
          onChange={(e) => {
            setStartTime(e.target.value);
            commitSchedule(startDate, endDate, e.target.value, endTime);
          }}
          className="h-9 w-24 px-2 text-xs tabular-nums"
          aria-label="Daily start time"
        />
        <span className="text-xs text-neutral-400 dark:text-neutral-500">→</span>
        <Input
          type="time"
          value={endTime}
          onChange={(e) => {
            setEndTime(e.target.value);
            commitSchedule(startDate, endDate, startTime, e.target.value);
          }}
          className="h-9 w-24 px-2 text-xs tabular-nums"
          aria-label="Daily end time"
        />
      </div>

      <div className="flex items-center gap-2">
        <Switch
          checked={ad.active}
          onCheckedChange={(active) =>
            void updateAd({ id: ad._id, active }).catch(() =>
              toast.error("Could not change visibility."),
            )
          }
          aria-label={ad.active ? "Pause advertisement" : "Resume advertisement"}
        />
        <span
          className={`w-20 text-xs ${
            !ad.active
              ? "text-neutral-400 dark:text-neutral-500"
              : hasSchedule(ad) && isWithinSchedule(ad, new Date())
                ? "text-signal font-medium"
                : "text-neutral-400 dark:text-neutral-500"
          }`}
        >
          {!ad.active
            ? "Paused"
            : hasSchedule(ad) && !isWithinSchedule(ad, new Date())
              ? "Scheduled"
              : "Playing"}
        </span>
      </div>

      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="icon"
          className="size-8"
          disabled={isFirst}
          onClick={() => void moveAd({ id: ad._id, direction: "up" })}
          aria-label="Move up"
        >
          <ChevronUp className="size-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="size-8"
          disabled={isLast}
          onClick={() => void moveAd({ id: ad._id, direction: "down" })}
          aria-label="Move down"
        >
          <ChevronDown className="size-4" />
        </Button>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="size-8 text-neutral-400 dark:text-neutral-500 hover:text-red-600"
              aria-label="Delete advertisement"
            >
              <Trash2 className="size-4" />
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete “{ad.title}”?</AlertDialogTitle>
              <AlertDialogDescription>
                This removes the image from storage and from the screen
                rotation. This cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep it</AlertDialogCancel>
              <AlertDialogAction
                className="bg-red-600 text-white hover:bg-red-700"
                onClick={() =>
                  void deleteAd({ id: ad._id }).then(() =>
                    toast.success("Advertisement deleted."),
                  )
                }
              >
                Delete
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </li>
  );
}

type Draft = {
  screenLabel: string;
  stationCrs: string;
  weatherLabel: string;
  weatherLat: string;
  weatherLon: string;
  defaultAdDurationSec: string;
  infoSlideDurationSec: string;
  infoSlideKind: "weather" | "clock" | "countdown";
  countdownDate: string;
  countdownLabel: string;
};

function toDraft(s: NonNullable<SettingsDoc>): Draft {
  const cd = (s as { countdownDate?: number }).countdownDate;
  return {
    screenLabel: s.screenLabel,
    stationCrs: s.stationCrs,
    weatherLabel: s.weatherLabel,
    weatherLat: String(s.weatherLat),
    weatherLon: String(s.weatherLon),
    defaultAdDurationSec: String(s.defaultAdDurationSec),
    infoSlideDurationSec: String(s.infoSlideDurationSec),
    infoSlideKind: (s as { infoSlideKind?: "weather" | "clock" | "countdown" }).infoSlideKind ?? "weather",
    countdownDate: cd ? toLocalInput(cd) : "",
    countdownLabel: (s as { countdownLabel?: string }).countdownLabel ?? "Countdown",
  };
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="text-[11px] font-medium uppercase tracking-[0.25em] text-neutral-400 dark:text-neutral-500">
        {label}
      </span>
      <div className="mt-2">{children}</div>
      {hint && <span className="mt-1.5 block text-xs text-neutral-400 dark:text-neutral-500">{hint}</span>}
    </label>
  );
}

function NoticesSection({
  workspaceId,
}: {
  workspaceId: Id<"workspaces"> | null;
}) {
  const notices =
    useQuery(
      api.notices.listForAdmin,
      workspaceId ? { workspaceId } : "skip",
    ) ?? [];
  const createNotice = useMutation(api.notices.createNotice);
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState({ title: "", body: "", durationSec: "15" });

  const submit = async () => {
    if (draft.title.trim() === "" && draft.body.trim() === "") {
      toast.error("Give the notice a title or some body text.");
      return;
    }
    if (!workspaceId) {
      toast.error("Choose or create a workspace first.");
      return;
    }
    try {
      await createNotice({
        workspaceId,
        title: draft.title,
        body: draft.body,
        durationSec: Math.round(Number(draft.durationSec)) || undefined,
      });
      toast.success("Notice added to the info block.");
      setDraft({ title: "", body: "", durationSec: "15" });
      setCreating(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not add notice.");
    }
  };

  return (
    <section className="mb-20">
      <SectionHeading
        index="02"
        title="Notices"
        description="Manual text slides shown in the info block after each rotation — with their own hold durations, like adverts."
      />

      <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
        <Button
          variant="outline"
          className="h-10 justify-start"
          onClick={() => setCreating((v) => !v)}
        >
          <Plus className="size-4" />
          Add a notice
        </Button>
      </div>

      {creating && (
        <div className="mt-4 space-y-3 rounded-md border border-border bg-neutral-50 px-4 py-4 dark:bg-neutral-900/50">
          <Input
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            placeholder="Title (e.g. Service update)"
            maxLength={60}
            className="h-10"
          />
          <Textarea
            value={draft.body}
            onChange={(e) => setDraft({ ...draft, body: e.target.value })}
            placeholder="Body text — each line becomes its own large line; blank lines add space."
            rows={3}
            maxLength={600}
          />
          <div className="flex items-center gap-2">
            <Input
              type="number"
              min={3}
              max={3600}
              value={draft.durationSec}
              onChange={(e) => setDraft({ ...draft, durationSec: e.target.value })}
              className="h-10 w-20 text-center tabular-nums"
              aria-label="Notice duration in seconds"
            />
            <span className="text-xs text-neutral-400 dark:text-neutral-500">sec on screen</span>
          </div>
          <div className="flex gap-2">
            <Button className="h-9 bg-signal text-white hover:bg-signal/85" onClick={() => void submit()}>
              Add notice
            </Button>
            <Button variant="ghost" className="h-9" onClick={() => setCreating(false)}>
              Cancel
            </Button>
          </div>
        </div>
      )}

      {notices.length === 0 ? (
        <p className="mt-10 text-sm text-muted-foreground">
          No notices yet — the info block shows only weather and departures.
        </p>
      ) : (
        <ul className="mt-10">
          {notices.map((n, i) => (
            <NoticeRow
              key={n._id}
              notice={n}
              isFirst={i === 0}
              isLast={i === notices.length - 1}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function NoticeRow({
  notice,
  isFirst,
  isLast,
}: {
  notice: FunctionReturnType<typeof api.notices.listForAdmin>[number];
  isFirst: boolean;
  isLast: boolean;
}) {
  const updateNotice = useMutation(api.notices.updateNotice);
  const deleteNotice = useMutation(api.notices.deleteNotice);
  const moveNotice = useMutation(api.notices.moveNotice);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({ title: notice.title, body: notice.body });
  const [duration, setDuration] = useState(String(notice.durationSec));

  const commitDuration = () => {
    const n = Math.round(Number(duration));
    if (Number.isFinite(n) && n !== notice.durationSec) {
      void updateNotice({ id: notice._id, durationSec: n }).catch(() =>
        toast.error("Could not update the duration."),
      );
    } else setDuration(String(notice.durationSec));
  };

  const save = async () => {
    try {
      await updateNotice({ id: notice._id, title: draft.title, body: draft.body });
      toast.success("Notice updated.");
      setEditing(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update notice.");
    }
  };

  return (
    <li className="border-b border-border py-4 first:border-t">
      {editing ? (
        <div className="space-y-3">
          <Input
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
            maxLength={60}
            className="h-10"
          />
          <Textarea
            value={draft.body}
            onChange={(e) => setDraft({ ...draft, body: e.target.value })}
            rows={3}
            maxLength={600}
          />
          <div className="flex gap-2">
            <Button size="sm" className="bg-signal text-white hover:bg-signal/85" onClick={() => void save()}>
              Save
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
              Cancel
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <div className="min-w-52 flex-1">
            <p className="truncate text-sm font-medium">{notice.title}</p>
            <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
              {notice.body || "(no body text)"}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Input
              type="number"
              min={3}
              max={3600}
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              onBlur={commitDuration}
              className="h-9 w-16 pr-1 text-center tabular-nums"
            />
            <span className="w-10 text-xs text-neutral-400 dark:text-neutral-500">sec</span>
            <Switch
              checked={notice.active}
              onCheckedChange={(active) =>
                void updateNotice({ id: notice._id, active }).catch(() =>
                  toast.error("Could not change visibility."),
                )
              }
              aria-label={notice.active ? "Hide notice" : "Show notice"}
            />
            <span
              className={`w-14 text-xs ${notice.active ? "text-signal font-medium" : "text-neutral-400"}`}
            >
              {notice.active ? "Showing" : "Hidden"}
            </span>
          </div>

          <div className="flex items-center gap-1">
            <Button variant="ghost" size="icon" className="size-8" disabled={isFirst}
              onClick={() => void moveNotice({ id: notice._id, direction: "up" })}
              aria-label="Move up">
              <ChevronUp className="size-4" />
            </Button>
            <Button variant="ghost" size="icon" className="size-8" disabled={isLast}
              onClick={() => void moveNotice({ id: notice._id, direction: "down" })}
              aria-label="Move down">
              <ChevronDown className="size-4" />
            </Button>

            <Button variant="ghost" size="icon" className="size-8" onClick={() => setEditing(true)}
              aria-label="Edit notice">
              <Pencil className="size-4" />
            </Button>

            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8 text-neutral-400 hover:text-red-600 dark:text-neutral-500"
                  aria-label="Delete notice"
                >
                  <Trash2 className="size-4" />
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete “{notice.title}”?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This removes the notice from the rotation. This cannot be undone.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Keep it</AlertDialogCancel>
                  <AlertDialogAction
                    className="bg-red-600 text-white hover:bg-red-700"
                    onClick={() =>
                      void deleteNotice({ id: notice._id }).then(() =>
                        toast.success("Notice deleted."),
                      )
                    }
                  >
                    Delete
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>
      )}
    </li>
  );
}

function FontsSection({
  workspaceId,
}: {
  workspaceId: Id<"workspaces"> | null;
}) {
  const fonts = useQuery(
    api.fonts.listFonts,
    workspaceId ? { workspaceId } : "skip",
  );
  const generateUploadUrl = useMutation(api.fonts.generateUploadUrl);
  const createFont = useMutation(api.fonts.createFont);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);

  const previewFaces = (fonts ?? []).flatMap((f) =>
    f.url ? [faceRule(f.family, f.url, f.format)] : [],
  );

  const handleFontFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    if (!workspaceId) {
      toast.error("Choose or create a workspace first.");
      return;
    }
    const candidates = Array.from(files).filter((f) =>
      /\.(woff2|woff|ttf|otf)$/i.test(f.name),
    );
    if (candidates.length === 0) {
      toast.error("Font files must be .woff2, .woff, .ttf or .otf.");
      return;
    }
    setUploading(true);
    try {
      for (const file of candidates) {
        if (file.size > 10 * 1024 * 1024) {
          toast.error(`${file.name} is over the 10 MB limit.`);
          continue;
        }
        const uploadUrl = await generateUploadUrl({});
        const res = await fetch(uploadUrl, {
          method: "POST",
          headers: { "Content-Type": file.type || "font/ttf" },
          body: file,
        });
        if (!res.ok) throw new Error(`Upload failed (${res.status})`);
        const { storageId } = await res.json();
        await createFont({
          workspaceId,
          storageId,
          name: file.name.replace(/\.[^.]+$/, "").slice(0, 60) || "Custom font",
          mimeType: file.type || "font/ttf",
          sizeBytes: file.size,
        });
        toast.success(`Uploaded “${file.name}”.`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Font upload failed.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <section className="mb-20">        <SectionHeading
          index="03"
          title="Typography"
        description="Upload brand fonts and choose where each applies — display type falls back to Archivo, body to Inter."
      />

      {previewFaces.length > 0 && <style>{previewFaces.join("\n")}</style>}

      <label
        className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-md border border-dashed px-6 py-10 text-center transition-colors ${
          dragging
            ? "border-neutral-950 bg-neutral-50 dark:border-neutral-200 dark:bg-neutral-900/50"
            : "border-border hover:border-neutral-400 hover:bg-neutral-50 dark:hover:border-neutral-500 dark:hover:bg-neutral-900/50"
        }`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void handleFontFiles(e.dataTransfer.files);
        }}
      >
        <input
          type="file"
          accept=".woff2,.woff,.ttf,.otf"
          multiple
          className="hidden"
          disabled={uploading}
          onChange={(e) => {
            void handleFontFiles(e.target.files);
            e.target.value = "";
          }}
        />
        {uploading ? (
          <Loader2 className="size-5 animate-spin text-neutral-400 dark:text-neutral-500" />
        ) : (
          <Type className="size-5 text-neutral-400 dark:text-neutral-500" />
        )}
        <span className="text-sm font-medium">
          {uploading ? "Uploading…" : "Drop font files here, or click to browse"}
        </span>
        <span className="text-xs text-neutral-400 dark:text-neutral-500">
          woff2, woff, ttf or otf · up to 10 MB each
        </span>
      </label>

      {fonts === undefined ? (
        <p className="mt-10 text-sm text-muted-foreground">Loading fonts…</p>
      ) : fonts.length === 0 ? (
        <p className="mt-10 text-sm text-muted-foreground">
          No custom fonts yet — the screen uses Archivo for display type and
          Inter for body text.
        </p>
      ) : (
        <ul className="mt-10">
          {fonts.map((font) => (
            <FontRow key={font._id} font={font} workspaceId={workspaceId} />
          ))}
        </ul>
      )}
    </section>
  );
}

function FontRow({
  font,
  workspaceId,
}: {
  font: FunctionReturnType<typeof api.fonts.listFonts>[number];
  workspaceId: Id<"workspaces"> | null;
}) {
  const setFontRole = useMutation(api.fonts.setFontRole);
  const deleteFont = useMutation(api.fonts.deleteFont);

  const changeRole = async (next: "none" | "body" | "display") => {
    if (!workspaceId) return;
    try {
      // Moving roles: clear the current slot first, then claim the new one.
      if (font.role && font.role !== next)
        await setFontRole({ workspaceId, role: font.role, fontId: null });
      if (next !== "none" && next !== font.role)
        await setFontRole({ workspaceId, role: next, fontId: font._id });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update role.");
    }
  };

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-border py-4 first:border-t">
      <div className="min-w-64 flex-1 rounded-md border border-border bg-neutral-50 px-4 py-3 dark:bg-neutral-900/50">
        <p className="truncate text-xl leading-snug" style={{ fontFamily: font.family }}>
          Departures 14:32 · Paddington 12°
        </p>
        <p className="mt-1.5 text-[11px] uppercase tracking-[0.25em] text-neutral-400 dark:text-neutral-500">
          {font.name} · {font.format} · {(font.sizeBytes / 1024).toFixed(0)} KB
        </p>
      </div>

      <Select
        value={font.role ?? "none"}
        onValueChange={(v) => void changeRole(v as "none" | "body" | "display")}
      >
        <SelectTrigger className="h-10 w-40" aria-label="Font role">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="none">Unused</SelectItem>
          <SelectItem value="body">Body type</SelectItem>
          <SelectItem value="display">Display type</SelectItem>
        </SelectContent>
      </Select>

      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="size-8 text-neutral-400 hover:text-red-600 dark:text-neutral-500"
            aria-label="Delete font"
          >
            <Trash2 className="size-4" />
          </Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{font.name}”?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes the font file and clears its assignment. This cannot
              be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep it</AlertDialogCancel>
            <AlertDialogAction
              className="bg-red-600 text-white hover:bg-red-700"
              onClick={() =>
                void deleteFont({ id: font._id }).then(() =>
                  toast.success("Font deleted."),
                )
              }
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </li>
  );
}

function inviteLink(code: string) {
  return `${window.location.origin}/admin?invite=${code}`;
}

/** Members, invite links and removals for the active workspace. */
function TeamSection({
  workspaceId,
}: {
  workspaceId: Id<"workspaces"> | null;
}) {
  const args: WorkspaceArgs = workspaceId ? { workspaceId } : "skip";
  const members = useQuery(api.workspaces.listMembers, args);
  const invites = useQuery(api.workspaces.listInvites, args);
  const workspaces = useQuery(api.workspaces.listMine);
  const createInvite = useMutation(api.workspaces.createInvite);
  const revokeInvite = useMutation(api.workspaces.revokeInvite);
  const removeMember = useMutation(api.workspaces.removeMember);
  const [lastLink, setLastLink] = useState<string | null>(null);
  const isOwner =
    workspaces?.find((w) => w._id === workspaceId)?.role === "owner";

  const makeInvite = () => {
    if (!workspaceId) return;
    void createInvite({ workspaceId })
      .then((invite) => {
        if (invite) setLastLink(inviteLink(invite.code));
      })
      .catch((err) =>
        toast.error(
          err instanceof Error ? err.message : "Could not create an invite.",
        ),
      );
  };

  const copyLink = async (link: string) => {
    try {
      await navigator.clipboard.writeText(link);
      toast.success("Invite link copied.");
    } catch {
      toast.error("Could not copy — select and copy the link manually.");
    }
  };

  return (
    <section className="mb-20">
      <SectionHeading
        index="04"
        title="Team"
        description="Invite people to manage this display with you. Owners can invite, revoke and remove — members can edit everything on screen."
      />

      {members === undefined ? (
        <p className="text-sm text-neutral-400 dark:text-neutral-500">
          Loading team…
        </p>
      ) : (
        <ul className="divide-y divide-border rounded-md border border-border">
          {members.map((m) => (
            <li
              key={m.userId}
              className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">
                  {m.name}
                  {m.isSelf && (
                    <span className="ml-2 text-xs font-normal text-neutral-400 dark:text-neutral-500">
                      (you)
                    </span>
                  )}
                </p>
                {m.email && (
                  <p className="truncate text-xs text-muted-foreground">
                    {m.email}
                  </p>
                )}
              </div>
              <span
                className={`rounded-full border px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.2em] ${
                  m.role === "owner"
                    ? "border-signal/40 text-signal"
                    : "border-border text-neutral-400 dark:text-neutral-500"
                }`}
              >
                {m.role}
              </span>
              {isOwner && m.role === "member" && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 text-neutral-400 hover:text-red-600 dark:text-neutral-500"
                  onClick={() =>
                    void removeMember({ workspaceId: workspaceId!, userId: m.userId })
                      .then(() => toast.success(`Removed ${m.name}.`))
                      .catch((err) =>
                        toast.error(
                          err instanceof Error
                            ? err.message
                            : "Could not remove that member.",
                        ),
                      )
                  }
                >
                  Remove
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}

      {isOwner && (
        <div className="mt-6 space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <Button
              variant="outline"
              className="h-10"
              disabled={!workspaceId}
              onClick={() => void makeInvite()}
            >
              <UserPlus className="size-4" />
              Create invite link
            </Button>
            <span className="text-xs text-neutral-400 dark:text-neutral-500">
              Links work once, for one person, and expire after 7 days.
            </span>
          </div>

          {lastLink && (
            <div className="flex flex-wrap items-center gap-2 rounded-md border border-signal/30 bg-signal/5 px-4 py-3">
              <code className="min-w-0 flex-1 truncate font-mono text-xs">
                {lastLink}
              </code>
              <Button
                variant="outline"
                size="sm"
                className="h-8"
                onClick={() => void copyLink(lastLink)}
              >
                <Copy className="size-3.5" />
                Copy
              </Button>
            </div>
          )}

          {invites && invites.length > 0 && (
            <ul className="divide-y divide-border rounded-md border border-border">
              {invites.map((i) => (
                <li
                  key={i._id}
                  className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3"
                >
                  <code className="font-mono text-sm tracking-[0.25em]">
                    {i.code}
                  </code>
                  <span className="text-xs text-neutral-400 dark:text-neutral-500">
                    expires {new Date(i.expiresAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                  </span>
                  <div className="ml-auto flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8"
                      onClick={() => void copyLink(inviteLink(i.code))}
                    >
                      <Copy className="size-3.5" />
                      Copy link
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 text-neutral-400 hover:text-red-600 dark:text-neutral-500"
                      onClick={() =>
                        void revokeInvite({
                          workspaceId: workspaceId!,
                          inviteId: i._id,
                        })
                      }
                    >
                      Revoke
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}

type AdventDraft = {
  enabled: boolean;
  title: string;
  accent: string;
  revealMode: "auto" | "all";
};

type AdventDoor = FunctionReturnType<typeof api.advent.listDoors>[number];

function AdventSection({
  workspaceId,
}: {
  workspaceId: Id<"workspaces"> | null;
}) {
  const calendar = useQuery(
    api.advent.getCalendar,
    workspaceId ? { workspaceId } : "skip",
  );
  const doors =
    useQuery(
      api.advent.listDoors,
      workspaceId ? { workspaceId } : "skip",
    ) ?? [];
  const ensureCalendar = useMutation(api.advent.ensureCalendar);
  const saveCalendar = useMutation(api.advent.saveCalendar);
  const [draft, setDraft] = useState<AdventDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [editingDay, setEditingDay] = useState<number | null>(null);

  // Every workspace gets a calendar document on its first visit. Repeating
  // this is harmless, which keeps StrictMode double-effects quiet.
  useEffect(() => {
    if (!workspaceId || calendar !== null) return;
    void ensureCalendar({ workspaceId }).catch(() =>
      toast.error("Could not set up the advent calendar."),
    );
  }, [calendar, ensureCalendar, workspaceId]);

  // Seed the form once per calendar document — not on every subscription
  // update, which would overwrite what is being typed.
  const seeded = useRef<string | null>(null);
  useEffect(() => {
    if (!calendar || seeded.current === calendar._id) return;
    seeded.current = calendar._id;
    setDraft({
      enabled: calendar.enabled,
      title: calendar.title,
      accent: calendar.accent,
      revealMode: calendar.revealMode,
    });
  }, [calendar]);

  const set = (patch: Partial<AdventDraft>) =>
    setDraft((current) => (current ? { ...current, ...patch } : current));

  const save = async () => {
    if (!workspaceId || !draft) return;
    setSaving(true);
    try {
      await saveCalendar({ workspaceId, ...draft });
      toast.success(
        draft.enabled
          ? "Advent calendar saved — paired displays will show it between rotations."
          : "Advent calendar saved. It stays off paired displays until you switch it on.",
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Could not save the advent calendar.",
      );
    } finally {
      setSaving(false);
    }
  };

  const byDay = new Map(doors.map((door) => [door.day, door]));
  const filled = doors.length;
  const editingDoor = editingDay === null ? null : byDay.get(editingDay) ?? null;

  return (
    <section className="mb-20">
      <SectionHeading
        index="07"
        title="KasaneLIVE Advent"
        description="A 24-door calendar that runs on paired displays through December. Each door opens on the screen's own date; fill them with whatever you like — headlines, messages, pictures."
      />

      {!draft ? (
        <p className="text-sm text-neutral-400 dark:text-neutral-500">
          Loading the advent calendar…
        </p>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-x-8 gap-y-7 sm:grid-cols-2">
            <Field
              label="Calendar"
              hint="When on, the advent slide joins the rotation on every paired display."
            >
              <label className="flex h-10 items-center gap-3">
                <Switch
                  checked={draft.enabled}
                  onCheckedChange={(enabled) => set({ enabled })}
                  aria-label="Show the advent calendar on displays"
                />
                <span className="text-sm text-muted-foreground">
                  {draft.enabled ? "Shown on displays" : "Hidden"}
                </span>
              </label>
            </Field>
            <Field label="Title" hint="Shown at the top of the calendar slide.">
              <Input
                value={draft.title}
                maxLength={80}
                onChange={(e) => set({ title: e.target.value })}
                className="h-10"
              />
            </Field>
            <Field
              label="Accent"
              hint="Used for opened doors and today's highlight."
            >
              <div className="flex h-10 items-center gap-3">
                <input
                  type="color"
                  value={draft.accent}
                  onChange={(e) => set({ accent: e.target.value })}
                  aria-label="Advent accent colour"
                  className="size-10 cursor-pointer rounded-md border border-border bg-transparent p-1"
                />
                <span className="font-mono text-sm uppercase text-muted-foreground">
                  {draft.accent}
                </span>
              </div>
            </Field>
            <Field
              label="Doors"
              hint="Auto opens one door a day through December; open all is for checking your work on the screen."
            >
              <Select
                value={draft.revealMode}
                onValueChange={(value) =>
                  set({ revealMode: value as "auto" | "all" })
                }
              >
                <SelectTrigger className="h-10" aria-label="How doors open">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="auto">One a day (December)</SelectItem>
                  <SelectItem value="all">Open every door (preview)</SelectItem>
                </SelectContent>
              </Select>
            </Field>
          </div>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Button
              className="h-10 bg-signal text-white hover:bg-signal/85"
              disabled={saving || !workspaceId}
              onClick={() => void save()}
            >
              {saving && <Loader2 className="size-4 animate-spin" />}
              Save calendar
            </Button>
            <span className="text-xs text-neutral-400 dark:text-neutral-500">
              {filled} of 24 doors filled
            </span>
          </div>

          <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {Array.from({ length: 24 }, (_, i) => i + 1).map((day) => {
              const door = byDay.get(day);
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => setEditingDay(day)}
                  disabled={!workspaceId}
                  className="group flex flex-col overflow-hidden rounded-md border border-border text-left transition-colors hover:border-neutral-400"
                >
                  <span
                    className="flex h-14 items-center justify-center border-b border-border text-lg font-light tabular-nums"
                    style={
                      door
                        ? { backgroundColor: `${draft.accent}14`, color: draft.accent }
                        : undefined
                    }
                  >
                    {day}
                  </span>
                  {door?.imageUrl && (
                    <img
                      src={door.imageUrl}
                      alt=""
                      className="h-16 w-full object-cover"
                    />
                  )}
                  <span className="line-clamp-2 min-h-10 px-2.5 py-2 text-xs leading-4 text-neutral-500 dark:text-neutral-400">
                    {door?.title || door?.message ? (
                      door.title || door.message
                    ) : (
                      <span className="text-neutral-300 dark:text-neutral-600">
                        Empty — click to fill
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </>
      )}

      {workspaceId && editingDay !== null && draft && (
        <AdventDoorDialog
          key={`${editingDay}-${editingDoor?._id ?? "new"}`}
          workspaceId={workspaceId}
          day={editingDay}
          door={editingDoor}
          accent={draft.accent}
          onClose={() => setEditingDay(null)}
        />
      )}
    </section>
  );
}

function AdventDoorDialog({
  workspaceId,
  day,
  door,
  accent,
  onClose,
}: {
  workspaceId: Id<"workspaces">;
  day: number;
  door: AdventDoor | null;
  accent: string;
  onClose: () => void;
}) {
  const generateUploadUrl = useMutation(api.advent.generateUploadUrl);
  const saveDoor = useMutation(api.advent.saveDoor);
  const deleteDoor = useMutation(api.advent.deleteDoor);
  const [title, setTitle] = useState(door?.title ?? "");
  const [message, setMessage] = useState(door?.message ?? "");
  const [file, setFile] = useState<File | null>(null);
  const [removingImage, setRemovingImage] = useState(false);
  const [saving, setSaving] = useState(false);

  const existingImage = door?.imageUrl ?? null;
  // Local previews are object URLs, so they are created once per file and
  // revoked when replaced (creating them during render would leak).
  const objectUrl = useMemo(
    () => (file ? URL.createObjectURL(file) : null),
    [file],
  );
  useEffect(() => {
    if (!objectUrl) return;
    return () => URL.revokeObjectURL(objectUrl);
  }, [objectUrl]);
  const previewUrl = objectUrl ?? (removingImage ? null : existingImage);
  const hasContent = title.trim() !== "" || message.trim() !== "" || Boolean(previewUrl);

  const submit = async () => {
    setSaving(true);
    try {
      let storageId: Id<"_storage"> | undefined;
      let mimeType: string | undefined;
      if (file) {
        if (file.size > 20 * 1024 * 1024)
          throw new Error("Pictures must be under 20 MB.");
        if (!file.type.startsWith("image/"))
          throw new Error("Doors can only use image files.");
        const uploadUrl = await generateUploadUrl({});
        const res = await fetch(uploadUrl, {
          method: "POST",
          headers: { "Content-Type": file.type },
          body: file,
        });
        if (!res.ok) throw new Error(`Upload failed (${res.status})`);
        const uploaded = (await res.json()) as { storageId: Id<"_storage"> };
        storageId = uploaded.storageId;
        mimeType = file.type;
      }
      await saveDoor({
        workspaceId,
        day,
        title,
        message,
        storageId,
        mimeType,
        clearImage: !file && removingImage,
      });
      toast.success(`Day ${day} saved.`);
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save that door.");
    } finally {
      setSaving(false);
    }
  };

  const clearDoor = async () => {
    setSaving(true);
    try {
      await deleteDoor({ workspaceId, day });
      toast.success(`Day ${day} cleared.`);
      onClose();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not clear that door.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Day {day}</DialogTitle>
          <DialogDescription>
            What opens when this door is revealed on the display.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          <Field label="Headline" hint="A few words — shown large in the calendar.">
            <Input
              value={title}
              maxLength={60}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Twenty-four sleeps"
              className="h-10"
            />
          </Field>
          <Field
            label="Message"
            hint="The note that sits under the headline. Line breaks are kept."
          >
            <Textarea
              value={message}
              maxLength={600}
              rows={4}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Anything you like — a thank you, an offer, a joke."
            />
          </Field>
          <Field
            label="Picture"
            hint="Optional. Shown above the message when this door is open."
          >
            <div className="space-y-3">
              {previewUrl ? (
                <div className="flex items-center gap-3">
                  <img
                    src={previewUrl}
                    alt=""
                    className="h-20 w-32 rounded-md border border-border object-cover"
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 text-neutral-500"
                    onClick={() => {
                      setFile(null);
                      setRemovingImage(true);
                    }}
                  >
                    <Trash2 className="size-3.5" />
                    Remove
                  </Button>
                </div>
              ) : null}
              <Input
                type="file"
                accept="image/*"
                className="h-10 py-2 text-xs"
                onChange={(e) => {
                  const picked = e.target.files?.[0] ?? null;
                  setFile(picked);
                  if (picked) setRemovingImage(false);
                }}
              />
            </div>
          </Field>
        </div>

        <DialogFooter className="gap-2">
          {door && (
            <Button
              variant="ghost"
              className="mr-auto text-red-600 hover:text-red-700"
              disabled={saving}
              onClick={() => void clearDoor()}
            >
              <Trash2 className="size-4" />
              Clear door
            </Button>
          )}
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button
            className="bg-signal text-white hover:bg-signal/85"
            disabled={saving || !hasContent}
            onClick={() => void submit()}
            style={{ backgroundColor: accent }}
          >
            {saving && <Loader2 className="size-4 animate-spin" />}
            Save day {day}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

type ThemeDraft = {
  accent: string;
  background: string;
  ink: string;
  headerAlign: "left" | "center";
  clock: "header" | "footer" | "hidden";
  footer: boolean;
  board: boolean;
  weatherSide: "left" | "right";
  clockAlign: "left" | "center";
  weatherAlign: "left" | "center";
};

const STOCK_LAYOUT = {
  headerAlign: "left",
  clock: "header",
  footer: true,
  board: false,
  weatherSide: "left",
  clockAlign: "left",
  weatherAlign: "left",
} as const satisfies Partial<ThemeDraft>;

const STOCK_THEME: ThemeDraft = {
  accent: "#c8334f",
  background: "#ffffff",
  ink: "#171717",
  ...STOCK_LAYOUT,
};

const THEME_PRESETS: { name: string; theme: ThemeDraft }[] = [
  { name: "Signal", theme: STOCK_THEME },
  {
    name: "Carbon",
    theme: {
      accent: "#e87484",
      background: "#0b0b0c",
      ink: "#f5f5f4",
      ...STOCK_LAYOUT,
    },
  },
  {
    name: "Gallery",
    theme: {
      accent: "#7e2334",
      background: "#faf7f2",
      ink: "#1c1917",
      ...STOCK_LAYOUT,
    },
  },
  {
    name: "Midnight",
    theme: {
      accent: "#38bdf8",
      background: "#0b1220",
      ink: "#e6edf7",
      ...STOCK_LAYOUT,
    },
  },
];

function ThemeSection({
  workspaceId,
}: {
  workspaceId: Id<"workspaces"> | null;
}) {
  const saved = useQuery(
    api.themes.getTheme,
    workspaceId ? { workspaceId } : "skip",
  );
  const saveTheme = useMutation(api.themes.saveTheme);
  const resetTheme = useMutation(api.themes.resetTheme);
  const [draft, setDraft] = useState<ThemeDraft>(STOCK_THEME);
  const [saving, setSaving] = useState(false);

  // Seed the form from whatever this workspace has stored, once per
  // workspace — re-seeding on each query refresh would fight the colour
  // pickers while they are open.
  const seededFor = useRef<string | null>(null);
  useEffect(() => {
    if (!workspaceId || saved === undefined) return;
    if (seededFor.current === workspaceId) return;
    seededFor.current = workspaceId;
    setDraft(saved ?? STOCK_THEME);
  }, [saved, workspaceId]);

  const set = (patch: Partial<ThemeDraft>) =>
    setDraft((current) => ({ ...current, ...patch }));

  const save = async () => {
    if (!workspaceId) return;
    setSaving(true);
    try {
      await saveTheme({ workspaceId, ...draft });
      toast.success("Theme saved — paired displays pick it up straight away.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save your theme.");
    } finally {
      setSaving(false);
    }
  };

  const reset = async () => {
    if (!workspaceId) return;
    setSaving(true);
    try {
      await resetTheme({ workspaceId });
      setDraft(STOCK_THEME);
      toast.success("Displays are back to the stock KasaneLIVE look.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not reset the theme.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="mb-20">
      <SectionHeading
        index="08"
        title="Advanced theming"
        description="Paint every slide of your displays in your own colours and decide where the information screens put things — the clock, the footer strip, even whether weather and departures share one screen."
      />

      <p className="text-[11px] font-medium uppercase tracking-[0.25em] text-neutral-400 dark:text-neutral-500">
        Palette
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {THEME_PRESETS.map((preset) => (
          <button
            key={preset.name}
            type="button"
            onClick={() => set(preset.theme)}
            className="flex items-center gap-2 rounded-md border border-border px-3 py-2 text-xs transition-colors hover:border-neutral-400"
          >
            <span className="flex -space-x-1">
              {[preset.theme.background, preset.theme.ink, preset.theme.accent].map(
                (colour) => (
                  <span
                    key={colour}
                    className="size-3.5 rounded-full border border-black/10"
                    style={{ backgroundColor: colour }}
                  />
                ),
              )}
            </span>
            {preset.name}
          </button>
        ))}
      </div>

      <div className="mt-7 grid grid-cols-1 gap-x-8 gap-y-7 sm:grid-cols-3">
        {(
          [
            ["accent", "Accent", "Highlights, today's door, the clock in the footer."],
            ["background", "Background", "Behind every slide except full-bleed adverts."],
            ["ink", "Text", "Headlines, values and body copy."],
          ] as const
        ).map(([key, label, hint]) => (
          <Field key={key} label={label} hint={hint}>
            <div className="flex h-10 items-center gap-3">
              <input
                type="color"
                value={draft[key]}
                onChange={(e) => set({ [key]: e.target.value })}
                aria-label={`${label} colour`}
                className="size-10 shrink-0 cursor-pointer rounded-md border border-border bg-transparent p-1"
              />
              <span className="font-mono text-sm uppercase text-muted-foreground">
                {draft[key]}
              </span>
            </div>
          </Field>
        ))}
      </div>

      <p className="mt-10 text-[11px] font-medium uppercase tracking-[0.25em] text-neutral-400 dark:text-neutral-500">
        Placement
      </p>
      <div className="mt-3 grid grid-cols-1 gap-x-8 gap-y-7 sm:grid-cols-2">
        <Field label="Header alignment" hint="Where titles sit on the information screens.">
          <Select
            value={draft.headerAlign}
            onValueChange={(value) =>
              set({ headerAlign: value as "left" | "center" })
            }
          >
            <SelectTrigger className="h-10" aria-label="Header alignment">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="left">Left aligned</SelectItem>
              <SelectItem value="center">Centred</SelectItem>
            </SelectContent>
          </Select>
        </Field>
        <Field label="Clock" hint="The time is part of the information screens — keep it in the header, move it to the footer, or hide it.">
          <Select
            value={draft.clock}
            onValueChange={(value) =>
              set({ clock: value as "header" | "footer" | "hidden" })
            }
          >
            <SelectTrigger className="h-10" aria-label="Clock placement">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="header">In the header</SelectItem>
              <SelectItem value="footer">In the footer</SelectItem>
              <SelectItem value="hidden">Hidden</SelectItem>
            </SelectContent>
          </Select>
        </Field>
        <Field
          label="Clock slide"
          hint="Where the time sits on the clock screen."
        >
          <Select
            value={draft.clockAlign}
            onValueChange={(value) =>
              set({ clockAlign: value as "left" | "center" })
            }
          >
            <SelectTrigger className="h-10" aria-label="Clock slide alignment">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="left">Left aligned</SelectItem>
              <SelectItem value="center">Centred</SelectItem>
            </SelectContent>
          </Select>
        </Field>
        <Field
          label="Weather slide"
          hint="Where the temperature and conditions sit on the weather screen."
        >
          <Select
            value={draft.weatherAlign}
            onValueChange={(value) =>
              set({ weatherAlign: value as "left" | "center" })
            }
          >
            <SelectTrigger className="h-10" aria-label="Weather slide alignment">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="left">Left aligned</SelectItem>
              <SelectItem value="center">Centred</SelectItem>
            </SelectContent>
          </Select>
        </Field>
        <Field
          label="Footer strip"
          hint="The KasaneLIVE wordmark, screen label and date along the bottom."
        >
          <label className="flex h-10 items-center gap-3">
            <Switch
              checked={draft.footer}
              onCheckedChange={(footer) => set({ footer })}
              aria-label="Show the footer strip"
            />
            <span className="text-sm text-muted-foreground">
              {draft.footer ? "Shown" : "Hidden"}
            </span>
          </label>
        </Field>
        <Field
          label="Combined info board"
          hint="Put weather and departures on one screen instead of separate slides."
        >
          <label className="flex h-10 items-center gap-3">
            <Switch
              checked={draft.board}
              onCheckedChange={(board) => set({ board })}
              aria-label="Combine weather and departures"
            />
            <span className="text-sm text-muted-foreground">
              {draft.board ? "One board" : "Separate slides"}
            </span>
          </label>
        </Field>
        <Field
          label="Weather panel side"
          hint="Which side of the combined board weather sits on; departures take the other."
        >
          <Select
            value={draft.weatherSide}
            onValueChange={(value) =>
              set({ weatherSide: value as "left" | "right" })
            }
            disabled={!draft.board}
          >
            <SelectTrigger className="h-10" aria-label="Weather panel side">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="left">Weather on the left</SelectItem>
              <SelectItem value="right">Weather on the right</SelectItem>
            </SelectContent>
          </Select>
        </Field>
      </div>

      <div className="mt-8">
        <p className="text-[11px] font-medium uppercase tracking-[0.25em] text-neutral-400 dark:text-neutral-500">
          Preview
        </p>
        <div
          className="mt-3 overflow-hidden rounded-md border border-border"
          style={{ backgroundColor: draft.background, color: draft.ink }}
        >
          <div
            className={`flex items-start justify-between border-b px-[4%] py-5 ${
              draft.headerAlign === "center" ? "justify-center text-center" : ""
            }`}
            style={{ borderColor: `color-mix(in srgb, ${draft.ink} 16%, ${draft.background})` }}
          >
            <div>
              <p className="text-[9px] uppercase tracking-[0.3em] opacity-50">
                Information
              </p>
              <p className="mt-1 text-xl font-light tracking-tight">
                {draft.board ? "Weather · Departures" : "Weather"}
              </p>
            </div>
            {draft.clock === "header" && (
              <span className="text-xl font-light tabular-nums opacity-50">
                10:42
              </span>
            )}
          </div>
          <div
            className={`flex items-end px-[4%] py-6 ${
              draft.weatherAlign === "center"
                ? "justify-center gap-6 text-center"
                : "justify-between"
            }`}
          >
            <p className="text-4xl font-extralight tracking-tight tabular-nums">
              18°
            </p>
            <p
              className="text-sm font-light tabular-nums"
              style={{ color: draft.accent }}
            >
              Paddington · 10:44
            </p>
          </div>
          {(draft.footer || draft.clock === "footer") && (
            <div
              className="flex items-center justify-between border-t px-[4%] py-3 text-[9px] uppercase tracking-[0.25em] opacity-50"
              style={{ borderColor: `color-mix(in srgb, ${draft.ink} 16%, ${draft.background})` }}
            >
              <span>{draft.footer ? "KasaneLIVE" : ""}</span>
              <span className="tabular-nums">
                {draft.clock === "footer" ? "10:42 · " : ""}Fri 5 Dec
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="mt-7 flex flex-wrap items-center gap-3">
        <Button
          className="h-10 bg-signal text-white hover:bg-signal/85"
          disabled={saving || !workspaceId}
          onClick={() => void save()}
        >
          {saving && <Loader2 className="size-4 animate-spin" />}
          Save theme
        </Button>
        <Button
          variant="ghost"
          className="h-10 text-neutral-500"
          disabled={saving || !workspaceId}
          onClick={() => void reset()}
        >
          Reset to stock
        </Button>
        <span className="text-xs text-neutral-400 dark:text-neutral-500">
          Saved colours apply in both light and dark mode on the display.
        </span>
      </div>
    </section>
  );
}

function SettingsSection({
  settings,
  workspaceId,
}: {
  settings: SettingsDoc;
  workspaceId: Id<"workspaces"> | null;
}) {
  // Keying the form by the settings id re-initializes its draft state from
  // the stored document (e.g. once ensureSettings creates it).
  if (settings === null) {
    return (
      <section>
        <SectionHeading index="05" title="Screen settings" />
        <p className="text-sm text-neutral-400 dark:text-neutral-500">Loading settings…</p>
      </section>
    );
  }
  return <SettingsForm key={settings._id} settings={settings} workspaceId={workspaceId} />;
}

function SettingsForm({
  settings,
  workspaceId,
}: {
  settings: NonNullable<SettingsDoc>;
  workspaceId: Id<"workspaces"> | null;
}) {
  const updateSettings = useMutation(api.settings.updateSettings);
  const regeneratePairingCode = useMutation(api.settings.regeneratePairingCode);
  const geocodeLocation = useAction(api.data.geocodeLocation);
  const [draft, setDraft] = useState<Draft>(() => toDraft(settings));
  const [saving, setSaving] = useState(false);
  const [geoQuery, setGeoQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [geoResults, setGeoResults] = useState<
    FunctionReturnType<typeof api.data.geocodeLocation> | null
  >(null);

  const set = (patch: Partial<Draft>) => setDraft({ ...draft, ...patch });

  const save = async () => {
    if (!workspaceId) return;
    const crs = draft.stationCrs.trim().toUpperCase();
    if (crs !== "" && !/^[A-Z]{3}$/.test(crs)) {
      toast.error("Station CRS must be exactly 3 letters, e.g. PAD — or leave it empty to disable the departures slide.");
      return;
    }
    const numbers = [
      draft.weatherLat,
      draft.weatherLon,
      draft.defaultAdDurationSec,
      draft.infoSlideDurationSec,
    ];
    if (numbers.some((n) => n.trim() === "" || !Number.isFinite(Number(n)))) {
      toast.error("Coordinates and durations must be numbers.");
      return;
    }
    setSaving(true);
    try {
      await updateSettings({
        workspaceId,
        screenLabel: draft.screenLabel,
        stationCrs: draft.stationCrs.toUpperCase(),
        weatherLabel: draft.weatherLabel,
        weatherLat: Number(draft.weatherLat),
        weatherLon: Number(draft.weatherLon),
        defaultAdDurationSec: Number(draft.defaultAdDurationSec),
        infoSlideDurationSec: Number(draft.infoSlideDurationSec),
        infoSlideKind: draft.infoSlideKind,
        countdownDate: draft.countdownDate
          ? new Date(draft.countdownDate).getTime()
          : undefined,
        countdownLabel: draft.countdownLabel,
      });
      toast.success("Screen settings saved.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save settings.");
    } finally {
      setSaving(false);
    }
  };

  const searchPlaces = async () => {
    setSearching(true);
    try {
      const results = await geocodeLocation({ query: geoQuery });
      setGeoResults(results);
      if (results.length === 0) toast.error("No matching place found.");
    } catch {
      toast.error("Location search failed.");
    } finally {
      setSearching(false);
    }
  };

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(settings.pairingCode);
      toast.success("Pairing code copied.");
    } catch {
      toast.error("Could not copy — note it down manually.");
    }
  };

  return (
    <>
      <section className="mb-20">
        <SectionHeading
          index="05"
          title="Screen settings"
          description="What the information slides show, and how long everything holds the screen."
        />
        <div className="grid grid-cols-1 gap-x-8 gap-y-7 sm:grid-cols-2">
          <Field label="Screen label" hint="Shown in the footer of information slides.">
            <Input
              value={draft.screenLabel}
              onChange={(e) => set({ screenLabel: e.target.value })}
              className="h-10"
            />
          </Field>
          <Field
            label="Station CRS"
            hint="3-letter National Rail code, e.g. PAD for London Paddington. Leave empty to disable the departures slide entirely."
          >
            <Input
              value={draft.stationCrs}
              maxLength={3}
              onChange={(e) =>
                set({ stationCrs: e.target.value.toUpperCase().replace(/[^A-Z]/g, "") })
              }
              className="h-10 font-mono uppercase tracking-[0.3em]"
            />
          </Field>
          <Field label="Weather location">
            <Input
              value={draft.weatherLabel}
              onChange={(e) => set({ weatherLabel: e.target.value })}
              className="h-10"
            />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Latitude">
              <Input
                type="number"
                step="any"
                value={draft.weatherLat}
                onChange={(e) => set({ weatherLat: e.target.value })}
                className="h-10 tabular-nums"
              />
            </Field>
            <Field label="Longitude">
              <Input
                type="number"
                step="any"
                value={draft.weatherLon}
                onChange={(e) => set({ weatherLon: e.target.value })}
                className="h-10 tabular-nums"
              />
            </Field>
          </div>
          <Field label="Ad duration" hint="Default hold time for newly uploaded adverts (seconds).">
            <Input
              type="number"
              min={3}
              max={3600}
              value={draft.defaultAdDurationSec}
              onChange={(e) => set({ defaultAdDurationSec: e.target.value })}
              className="h-10 tabular-nums"
            />
          </Field>
          <Field label="Info slide duration" hint="How long the info screen holds between rotations (seconds).">
            <Input
              type="number"
              min={3}
              max={120}
              value={draft.infoSlideDurationSec}
              onChange={(e) => set({ infoSlideDurationSec: e.target.value })}
              className="h-10 tabular-nums"
            />
          </Field>
          <Field
            label="Info screen"
            hint="Choose what the info slide shows between rotations."
          >
            <Select
              value={draft.infoSlideKind}
              onValueChange={(v) =>
                set({ infoSlideKind: v as "weather" | "clock" })
              }
            >
              <SelectTrigger className="ml-auto h-10" aria-label="Info screen content">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="weather">Weather display</SelectItem>
                <SelectItem value="clock">Full-screen clock</SelectItem>
                <SelectItem value="countdown">Event countdown</SelectItem>
              </SelectContent>
            </Select>
          </Field>
        </div>

        {draft.infoSlideKind === "countdown" && (
          <div className="mt-6 grid grid-cols-1 items-end gap-x-8 gap-y-7 sm:grid-cols-2">
            <Field
              label="Countdown target"
              hint="Date the countdown leads to. The slide counts whole days."
            >
              <Input
                type="date"
                value={draft.countdownDate ? draft.countdownDate.split("T")[0] : ""}
                onChange={(e) =>
                  set({
                    countdownDate: e.target.value ? `${e.target.value}T00:00` : "",
                  })
                }
                className="h-10 tabular-nums"
              />
            </Field>
            <Field label="Countdown label" hint="e.g. “Winter break” — shown above the day count.">
              <Input
                value={draft.countdownLabel}
                maxLength={60}
                onChange={(e) => set({ countdownLabel: e.target.value })}
                className="h-10"
              />
            </Field>
          </div>
        )}

        <div className="mt-6 flex items-center gap-3">
          <Button
            onClick={() => void save()}
            disabled={saving}
            className="h-10 bg-signal text-white hover:bg-signal/85"
          >
            {saving && <Loader2 className="size-4 animate-spin" />}
            Save settings
          </Button>
          <div className="flex flex-1 items-center gap-2">
            <Input
              value={geoQuery}
              onChange={(e) => setGeoQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void searchPlaces();
                }
              }}
              placeholder="Find a place to fill the coordinates above…"
              className="h-10"
            />
            <Button
              variant="outline"
              className="h-10"
              disabled={searching || geoQuery.trim().length < 2}
              onClick={() => void searchPlaces()}
            >
              {searching ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                "Search"
              )}
            </Button>
          </div>
        </div>

        {geoResults && geoResults.length > 0 && (
          <ul className="mt-4 divide-y divide-border rounded-md border border-border">
            {geoResults.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  className="flex w-full items-baseline justify-between px-4 py-3 text-left text-sm transition-colors hover:bg-neutral-50 dark:bg-neutral-900/50"
                  onClick={() => {
                    set({
                      weatherLabel: r.name,
                      weatherLat: String(r.lat),
                      weatherLon: String(r.lon),
                    });
                    setGeoResults(null);
                    setGeoQuery("");
                    toast.success(`Location set to ${r.name}.`);
                  }}
                >
                  <span className="font-medium">{r.name}</span>
                  <span className="text-xs text-neutral-400 dark:text-neutral-500">{r.region}</span>
                </button>
              </li>
            ))}
          </ul>
        )}

        <p className="mt-8 rounded-md border border-border bg-neutral-50 dark:bg-neutral-900/50 px-4 py-3 text-xs leading-5 text-neutral-500">
          Live departures use the National Rail Enquiries Darwin feed. Register
          free at opendata.nationalrail.co.uk, then add NRE_USERNAME and
          NRE_PASSWORD in the project&apos;s Keys tab — until then a labelled
          demo board is shown. With no station CRS set, the departures slide is
          disabled and only weather appears between adverts. Weather is fetched
          live from Open-Meteo, no key required.
        </p>
      </section>

      <section>
        <SectionHeading
          index="06"
          title="Pair a display"
          description="Open /display on the screen, enter the code once, and it stays paired."
        />
        <div className="flex flex-wrap items-center gap-6">
          <span className="inline-flex items-center gap-3 rounded-md border border-border px-6 py-4 font-mono text-3xl tracking-[0.35em] tabular-nums">
            <span className="size-3 rounded-full bg-signal" />
            {settings.pairingCode}
          </span>
          <div className="flex items-center gap-2">
            <Button variant="outline" className="h-10" onClick={() => void copyCode()}>
              <Copy className="size-4" />
              Copy
            </Button>
            <Button
              variant="ghost"
              className="h-10 text-neutral-500"
              onClick={() => {
                if (!workspaceId) return;
                void regeneratePairingCode({ workspaceId }).then(() =>
                  toast.success("New pairing code generated."),
                );
              }}
            >
              <RefreshCw className="size-4" />
              Regenerate
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
