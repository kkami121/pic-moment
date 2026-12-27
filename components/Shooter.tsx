"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { drawVideo, getCameraErrorKey, getCameraStream, stopMediaStream, toBlob, type CameraErrorKey } from "@/lib/camera";
import { drawCut, HALF_WIDTH, type Img } from "@/lib/compose";
import type { Shot } from "@/lib/db";
import { gradeCanvas } from "@/lib/grade";
import type { Side } from "@/lib/halves";
import { useT } from "@/lib/localeContext";
import { getLook } from "@/lib/looks";
import { beep, shutter, unlockSound } from "@/lib/sound";
import PencilToggle from "./PencilToggle";
import styles from "./Shooter.module.css";

type Props = {
  /** 이번에 찍을 컷 번호. 한 컷만 다시 찍을 때는 하나만 들어옵니다. */
  indices: number[];
  aspect: number;
  looks: string[];
  half?: { side: Side; partner?: Img[] };
  onShot: (index: number, shot: Shot) => void;
  onDone: () => void;
  /** 카메라 대신 가진 사진으로 채우기 */
  onUpload?: (files: File[]) => void;
  /** 흑백/컬러 스위치. 빈 문자열이면 테마 기본 톤 */
  tone?: { value: string; onChange: (lookId: string) => void };
};
type Phase = "idle" | "count" | "flash" | "hold";

const FRAME_GAP = 200;
const FRAME_COUNT = 10;
const TIMERS = [3, 5, 8];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default function Shooter({ indices, aspect, looks, half, onShot, onDone, onUpload, tone }: Props) {
  const t = useT();
  const videoRef = useRef<HTMLVideoElement>(null);
  const viewRef = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<CameraErrorKey | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [deviceId, setDeviceId] = useState("");
  const [mirror, setMirror] = useState(true);
  const [sound, setSound] = useState(true);
  const [timer, setTimer] = useState(5);
  const [running, setRunning] = useState(false);
  const [paused, setPaused] = useState(false);
  const [phase, setPhase] = useState<Phase>("idle");
  const [step, setStep] = useState(0);
  const [count, setCount] = useState(0);
  const [thumbs, setThumbs] = useState<Record<number, string>>({});

  const shotAspect = half ? 3 / 4 : aspect;
  const viewAspect = half ? 4 / 3 : aspect;
  // 촬영 루프와 그리기 루프가 항상 최신 값을 읽도록 모아 둡니다.
  const live = useRef({ mirror, sound, timer, paused, now: false, hold: false, index: indices[0] ?? 0, looks, half, onShot, onDone });
  Object.assign(live.current, { mirror, sound, timer, paused, looks, half, onShot, onDone });

  useEffect(() => {
    let stream: MediaStream | null = null;
    let cancelled = false;
    setReady(false);
    setError(null);
    void (async () => {
      try {
        stream = await getCameraStream({ deviceId });
        if (cancelled) return stopMediaStream(stream);
        const video = videoRef.current!;
        video.srcObject = stream;
        await video.play();
        if (cancelled) return;
        const track = stream.getVideoTracks()[0];
        setMirror(track?.getSettings().facingMode !== "environment");
        track?.addEventListener("ended", () => !cancelled && setError("cameraGeneric"));
        setDevices((await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput" && d.deviceId));
        if (!cancelled) setReady(true);
      } catch (e) {
        if (!cancelled) setError(getCameraErrorKey(e));
      }
    })();
    return () => {
      cancelled = true;
      stopMediaStream(stream);
    };
  }, [deviceId, attempt]);

  // 실시간 미리보기: 결과물과 같은 룩을 입혀 보여 줍니다.
  useEffect(() => {
    if (!ready) return;
    const raw = document.createElement("canvas");
    const frame = document.createElement("canvas");
    let id = 0;
    let last = 0;
    const draw = (time: number) => {
      id = requestAnimationFrame(draw);
      if (time - last < 33 || live.current.hold) return;
      last = time;
      const view = viewRef.current;
      const { half: h, index, looks: ls, mirror: m } = live.current;
      if (!view || !drawVideo(raw, videoRef.current!, shotAspect, 640, m)) return;
      const height = raw.height;
      const width = Math.round(height * viewAspect);
      if (frame.width !== width || frame.height !== height) {
        frame.width = view.width = width;
        frame.height = view.height = height;
      }
      const partner = h?.partner?.[index];
      drawCut(
        frame.getContext("2d")!,
        h ? (h.side === "left" ? { left: raw, right: partner } : { left: partner, right: raw }) : { full: raw },
        width, height
      );
      view.getContext("2d")!.drawImage(gradeCanvas(frame, getLook(ls[index % ls.length]!), (time % 1000) / 100), 0, 0);
    };
    id = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(id);
  }, [ready, shotAspect, viewAspect]);

  const indicesKey = indices.join();
  useEffect(() => {
    if (!running) return;
    let cancelled = false;
    const state = live.current;
    const list = indicesKey.split(",").map(Number);
    const small = document.createElement("canvas");
    const full = document.createElement("canvas");
    let lock: WakeLockSentinel | undefined;
    navigator.wakeLock?.request("screen").then((l) => (cancelled ? void l.release() : (lock = l)), () => undefined);

    void (async () => {
      for (const [n, index] of list.entries()) {
        state.index = index;
        state.now = false;
        setStep(n);
        setPhase("count");
        const frames: Promise<Blob>[] = [];
        let remaining = state.timer * 1000;
        let shown = -1;
        let sinceFrame = FRAME_GAP;
        let before = performance.now();
        while (remaining > 0 && !state.now) {
          const second = Math.ceil(remaining / 1000);
          if (second !== shown) {
            shown = second;
            setCount(second);
            if (state.sound && second <= 3) beep(second === 1);
          }
          await sleep(50);
          if (cancelled) return;
          const time = performance.now();
          const delta = time - before;
          before = time;
          if (state.paused) continue;
          remaining -= delta;
          sinceFrame += delta;
          // 반쪽 네컷은 사진만 올리므로 움직이는 컷을 모으지 않습니다.
          if (!state.half && sinceFrame >= FRAME_GAP && drawVideo(small, videoRef.current!, shotAspect, 360, state.mirror)) {
            sinceFrame = 0;
            frames.push(toBlob(small, "image/jpeg", 0.8));
            if (frames.length > FRAME_COUNT) void frames.shift();
          }
        }
        setPhase("flash");
        await sleep(280); // 화면 플래시가 얼굴에 닿고 카메라 노출이 따라올 시간
        if (cancelled) return;
        if (!drawVideo(full, videoRef.current!, shotAspect, state.half ? 1200 : 1440, state.mirror)) {
          setError("cameraGeneric");
          setRunning(false);
          setPhase("idle");
          return;
        }
        if (state.sound) shutter();
        const view = viewRef.current;
        if (view) {
          small.width = Math.round(viewAspect * 120);
          small.height = 120;
          small.getContext("2d")!.drawImage(view, 0, 0, small.width, small.height);
          const url = small.toDataURL("image/jpeg", 0.8);
          setThumbs((prev) => ({ ...prev, [index]: url }));
        }
        const [blob, clips] = await Promise.all([toBlob(full, "image/jpeg", state.half ? 0.88 : 0.93), Promise.all(frames)]);
        await sleep(90);
        state.hold = true; // 방금 찍힌 장면을 잠깐 보여 줍니다
        setPhase("hold");
        if (cancelled) return;
        state.onShot(index, { id: crypto.randomUUID?.() ?? `${Date.now()}-${index}`, blob, frames: clips });
        await sleep(900);
        state.hold = false;
        if (cancelled) return;
      }
      state.onDone();
    })().catch(() => {
      if (cancelled) return;
      setError("cameraGeneric");
      setRunning(false);
      setPhase("idle");
    });
    return () => {
      cancelled = true;
      state.hold = false;
      void lock?.release();
    };
  }, [running, indicesKey, shotAspect, viewAspect]);

  useEffect(() => {
    const hide = () => document.hidden && setPaused(true);
    document.addEventListener("visibilitychange", hide);
    return () => document.removeEventListener("visibilitychange", hide);
  }, []);

  const start = useCallback(() => {
    unlockSound();
    setPaused(false);
    setRunning(true);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Space" || (e.target as HTMLElement).closest("button, select, input, a")) return;
      e.preventDefault();
      if (running) live.current.now = true;
      else if (ready && !error) start();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [running, ready, error, start]);

  return (
    <section className={styles.booth}>
      <p className={styles.lens} aria-hidden><i />{t.lookHere}</p>
      <div className={styles.finder} style={{ "--ar": viewAspect } as React.CSSProperties}>
        <video ref={videoRef} playsInline muted className={styles.video} />
        <canvas ref={viewRef} className={styles.view} />
        {half && !half.partner && ready && (
          <span
            className={styles.empty}
            style={{ [half.side === "left" ? "right" : "left"]: 0, width: `${(1 - HALF_WIDTH) * 100}%` }}
          >
            {t.emptyHalf}
          </span>
        )}
        <span className={styles.drape} data-side="left" data-open={ready} aria-hidden />
        <span className={styles.drape} data-side="right" data-open={ready} aria-hidden />
        {phase === "count" && !paused && <span key={count} className={styles.count} aria-live="assertive">{count}</span>}
        {!ready && !error && <p className={styles.message}>{t.cameraLoading}</p>}
        {error && (
          <div className={styles.message} role="alert">
            <p>{t[error]}</p>
            <button type="button" className="btn" onClick={() => setAttempt((a) => a + 1)}>{t.retryCamera}</button>
          </div>
        )}
      </div>

      <ol className={styles.slots} aria-label={`${running ? step + 1 : 0} / ${indices.length}`}>
        {indices.map((i, n) => (
          <li key={i} style={{ aspectRatio: viewAspect }} data-now={running && n === step}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {thumbs[i] ? <img src={thumbs[i]} alt="" /> : n + 1}
          </li>
        ))}
      </ol>

      {running ? (
        <div className={styles.controls}>
          <button type="button" className="btn" onClick={() => setPaused((p) => !p)}>{paused ? t.resume : t.pause}</button>
          <button type="button" className="btn btnRed" disabled={phase !== "count"} onClick={() => { setPaused(false); live.current.now = true; }}>
            {t.shootNow}
          </button>
        </div>
      ) : (
        <div className={styles.controls}>
          {tone && (
            <PencilToggle
              label={t.toneLabel} value={tone.value} onChange={tone.onChange}
              options={[["silver", t.toneBw], ["", t.toneAuto], ["flash", t.toneColor]]}
            />
          )}
          <button type="button" className={styles.start} disabled={!ready || !!error} onClick={start}>
            <i aria-hidden />
            {t.startShooting}
          </button>
          <p>{t.shootHint.replace("{total}", String(indices.length))}</p>
          <div className={styles.options}>
            <fieldset>
              <legend>{t.timerLabel}</legend>
              {TIMERS.map((s) => (
                <label key={s}>
                  <input type="radio" name="timer" checked={timer === s} onChange={() => setTimer(s)} />
                  <span>{t.seconds.replace("{n}", String(s))}</span>
                </label>
              ))}
            </fieldset>
            <label className={styles.check}>
              <input type="checkbox" className="switch" checked={mirror} onChange={(e) => setMirror(e.target.checked)} /> {t.mirror}
            </label>
            <label className={styles.check}>
              <input type="checkbox" className="switch" checked={sound} onChange={(e) => setSound(e.target.checked)} /> {t.sound}
            </label>
            {devices.length > 1 && (
              <select aria-label={t.cameraLabel} value={deviceId} onChange={(e) => setDeviceId(e.target.value)}>
                {!deviceId && <option value="">{t.cameraLabel}</option>}
                {devices.map((d, i) => (
                  <option key={d.deviceId} value={d.deviceId}>{d.label || `${t.cameraLabel} ${i + 1}`}</option>
                ))}
              </select>
            )}
            {onUpload && (
              <label className={styles.upload}>
                <input type="file" accept="image/*" multiple className="srOnly" onChange={(e) => { onUpload([...(e.target.files ?? [])]); e.target.value = ""; }} />
                {t.uploadPhotos}
              </label>
            )}
            {onUpload && <Link href="/" className="linkBtn">{t.goHome}</Link>}
          </div>
        </div>
      )}
      {phase === "flash" && <div className={styles.flash} />}
    </section>
  );
}
