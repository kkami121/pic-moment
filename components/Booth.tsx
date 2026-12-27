"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toBlob } from "@/lib/camera";
import { drawCover, loadImage, type Cut } from "@/lib/compose";
import { addMyHalf, clearDraft, loadDraft, saveDraft, type Draft, type Shot } from "@/lib/db";
import { createHalf, HalfError, NOTE_MAX, type Side } from "@/lib/halves";
import { useLocale, useT } from "@/lib/localeContext";
import { DUO_THEMES, getTheme, shotsToTake, THEMES } from "@/lib/themes";
import Darkroom from "./Darkroom";
import PickCuts from "./PickCuts";
import Shooter from "./Shooter";
import StripCanvas from "./StripCanvas";
import ThemeGallery from "./ThemeGallery";
import room from "./Room.module.css";
import styles from "./Booth.module.css";

type Step = "setup" | "shoot" | "pick" | "print" | "send";
type Props = { half: boolean; initialTheme: string | null };

export default function Booth({ half, initialTheme }: Props) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const themes = half ? DUO_THEMES : THEMES;
  const [step, setStep] = useState<Step>(!half && initialTheme ? "shoot" : "setup");
  const [themeId, setThemeId] = useState(themes.find((x) => x.id === initialTheme)?.id ?? themes[0]!.id);
  const [side, setSide] = useState<Side>("left");
  const [shots, setShots] = useState<Shot[]>([]);
  const [picks, setPicks] = useState<number[]>([]);
  const [retake, setRetake] = useState<number | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [cuts, setCuts] = useState<Cut[]>([]);
  const [printed, setPrinted] = useState<{ id: string; at: number } | null>(null);
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [tone, setTone] = useState("");

  const theme = getTheme(themeId);
  const total = shotsToTake(theme.cuts);
  const indices = useMemo(() => (retake !== null ? [retake] : Array.from({ length: total }, (_, i) => i)), [retake, total]);
  const picked = useMemo(() => picks.map((i) => shots[i]!).filter(Boolean), [picks, shots]);

  useEffect(() => {
    if (!half) loadDraft().then((d) => d?.shots.length && setDraft(d), () => undefined);
  }, [half]);

  // 새로고침해도 이어서 고를 수 있도록 촬영을 마치면 기기에 임시 보관합니다.
  useEffect(() => {
    if (!half && step === "pick" && shots.length) {
      saveDraft({ key: "solo", themeId, shots, savedAt: Date.now() }).catch(() => undefined);
    }
  }, [half, step, shots, themeId]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [step]);

  const reset = (next: Step) => {
    setShots([]);
    setPicks([]);
    setRetake(null);
    setStep(next);
  };

  const finishPicking = async () => {
    setError("");
    try {
      const images = await Promise.all(picked.map((s) => loadImage(s.blob)));
      setCuts(images.map((img) => (half ? { [side]: img } : { full: img })));
      if (half) return setStep("send");
      setPrinted({ id: `solo-${Date.now()}`, at: Date.now() });
      setStep("print");
    } catch {
      setError(t.renderFailed);
    }
  };

  const upload = async (files: File[]) => {
    if (files.length < theme.cuts) return setError(t.pickTitle.replace("{n}", String(theme.cuts)));
    setError("");
    const aspect = half ? 3 / 4 : theme.aspect;
    try {
      const made: Shot[] = [];
      for (const [i, file] of files.slice(0, total).entries()) {
        const canvas = document.createElement("canvas");
        canvas.height = half ? 1200 : 1440;
        canvas.width = Math.round(canvas.height * aspect);
        drawCover(canvas.getContext("2d")!, await loadImage(file), 0, 0, canvas.width, canvas.height);
        made.push({ id: `${Date.now()}-${i}`, blob: await toBlob(canvas, "image/jpeg", half ? 0.85 : 0.93), frames: [] });
      }
      setShots(made);
      setPicks([]);
      setStep("pick");
    } catch {
      setError(t.renderFailed);
    }
  };

  const send = async () => {
    setSending(true);
    setError("");
    try {
      const made = await createHalf(picked.map((s) => s.blob), { themeId, paperId: theme.papers[0]!.id, side, note: note.trim() });
      addMyHalf({ ...made, createdAt: Date.now() });
      router.push(`/half/${made.id}`);
    } catch (e) {
      setError(e instanceof HalfError && e.status === 429 ? t.tooMany : t.uploadFailed);
      setSending(false);
    }
  };

  if (step === "shoot") {
    return (
      <>
      {error && <p className="notice" role="alert">{error}</p>}
      <Shooter
        key={`${themeId}-${retake}`}
        indices={indices}
        aspect={theme.aspect}
        looks={!half && tone ? [tone] : theme.looks}
        half={half ? { side } : undefined}
        onShot={(i, shot) => setShots((prev) => { const next = [...prev]; next[i] = shot; return next; })}
        onDone={() => { setError(""); setRetake(null); setStep("pick"); }}
        onUpload={retake === null ? (files) => void upload(files) : undefined}
        tone={half ? undefined : { value: tone, onChange: setTone }}
      />
      </>
    );
  }

  if (step === "pick") {
    return (
      <>
        {error && <p className="notice" role="alert">{error}</p>}
        <PickCuts
          theme={theme} shots={shots} lookId={tone} side={half ? side : undefined} picks={picks} onPicks={setPicks}
          onRetake={(i) => { setRetake(i); setStep("shoot"); }}
          onReshoot={() => reset("shoot")}
          onNext={() => void finishPicking()}
        />
      </>
    );
  }

  if (step === "print" && printed) {
    return (
      <Darkroom
        key={printed.id} albumId={printed.id} createdAt={printed.at} title={t.resultTitle} theme={theme} cuts={cuts} shots={picked} initialLook={tone}
        footer={
          <div className={room.actions}>
            <button type="button" className="linkBtn" onClick={() => { void clearDraft().catch(() => undefined); setDraft(null); reset("setup"); }}>{t.shootAgain}</button>
            <Link href="/" className="linkBtn">{t.goHome}</Link>
          </div>
        }
      />
    );
  }

  if (step === "send") {
    return (
      <section className={room.room}>
        <div className={room.table}>
          <StripCanvas className={room.strip} label={t.setupDuoTitle} theme={theme} paper={theme.papers[0]!} cuts={cuts} duo text={note} />
        </div>
        <div className={room.panel}>
          <h1>{t.duoCta}</h1>
          <div className={room.field}>
            <h2><label htmlFor="note">{t.noteLabel}</label></h2>
            <input id="note" className={room.text} value={note} maxLength={NOTE_MAX} onChange={(e) => setNote(e.target.value)} />
          </div>
          <p className={room.sub}>{t.uploadConsent}</p>
          {error && <p className="notice" role="alert">{error}</p>}
          <div className={room.actions}>
            <button type="button" className="btn btnRed" disabled={sending} onClick={() => void send()}>{sending ? t.uploading : t.makeLink}</button>
            <button type="button" className="linkBtn" disabled={sending} onClick={() => setStep("pick")}>{t.retake}</button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className={styles.setup}>
      <h1>{half ? t.setupDuoTitle : t.setupTitle}</h1>
      <p className={styles.desc}>{half ? t.duoDesc : t.themesTitle}</p>

      {draft && (
        <div className={styles.resume}>
          <p>{t.resumeText}</p>
          <button type="button" className="btn" onClick={() => { setThemeId(draft.themeId); setShots(draft.shots); setPicks([]); setStep("pick"); }}>{t.resumeButton}</button>
          <button type="button" className="linkBtn" onClick={() => { void clearDraft().catch(() => undefined); setDraft(null); }}>{t.discard}</button>
        </div>
      )}

      {half && (
        <fieldset className={styles.sides}>
          <legend>{t.sideLabel}</legend>
          {(["left", "right"] as const).map((s) => (
            <button key={s} type="button" aria-pressed={side === s} onClick={() => setSide(s)}>
              <span className={styles.halfIcon} data-side={s} aria-hidden />
              {s === "left" ? t.sideLeft : t.sideRight}
            </button>
          ))}
        </fieldset>
      )}

      <ThemeGallery
        themes={themes} locale={locale} cutsLabel={t.cutsLabel}
        wrap={(x, className, content) => (
          <button type="button" className={className} aria-pressed={themeId === x.id} onClick={() => setThemeId(x.id)}>{content}</button>
        )}
      />

      <div className={styles.bar}>
        <p>{t.setupDesc.replace("{total}", String(total)).replace("{cuts}", String(theme.cuts))}</p>
        <button type="button" className="btn btnRed" onClick={() => setStep("shoot")}>{t.enterBooth}</button>
        <Link href="/" className="linkBtn">{t.goHome}</Link>
      </div>
    </section>
  );
}
