"use client";

import { useEffect, useMemo, useState } from "react";
import { loadImage, type Cut, type Img } from "@/lib/compose";
import type { Shot } from "@/lib/db";
import type { Side } from "@/lib/halves";
import { useT } from "@/lib/localeContext";
import type { Theme } from "@/lib/themes";
import StripCanvas from "./StripCanvas";
import styles from "./Room.module.css";

type Props = {
  theme: Theme;
  shots: Shot[];
  side?: Side;
  lookId?: string;
  picks: number[];
  onPicks: (picks: number[]) => void;
  onRetake: (index: number) => void;
  onReshoot: () => void;
  onNext: () => void;
};

export default function PickCuts({ theme, shots, side, lookId, picks, onPicks, onRetake, onReshoot, onNext }: Props) {
  const t = useT();
  const [images, setImages] = useState<Img[]>([]);
  const [urls, setUrls] = useState<string[]>([]);
  useEffect(() => {
    const made = shots.map((s) => URL.createObjectURL(s.blob));
    setUrls(made);
    return () => made.forEach((u) => URL.revokeObjectURL(u));
  }, [shots]);
  useEffect(() => {
    let cancelled = false;
    Promise.all(shots.map((s) => loadImage(s.blob))).then((v) => !cancelled && setImages(v), () => undefined);
    return () => {
      cancelled = true;
    };
  }, [shots]);

  const cuts = useMemo<Cut[]>(() => picks.map((i) => (side ? { [side]: images[i] } : { full: images[i] })), [picks, images, side]);
  const toggle = (i: number) => {
    if (picks.includes(i)) onPicks(picks.filter((p) => p !== i));
    else if (picks.length < theme.cuts) onPicks([...picks, i]);
  };

  return (
    <section className={styles.room}>
      <div className={styles.table}>
        <StripCanvas className={styles.strip} label={t.pickTitle.replace("{n}", String(theme.cuts))} theme={theme} paper={theme.papers[0]!} cuts={cuts} duo={!!side} lookId={lookId} scale={0.6} />
      </div>
      <div className={styles.panel}>
        <h1>{t.pickTitle.replace("{n}", String(theme.cuts))}</h1>
        <p className={styles.sub}>{t.pickDesc}</p>
        <ul className={styles.shots}>
          {urls.map((url, i) => {
            const order = picks.indexOf(i);
            return (
              <li key={shots[i]!.id}>
                <button type="button" className={styles.shot} aria-pressed={order >= 0} disabled={order < 0 && picks.length >= theme.cuts} onClick={() => toggle(i)}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url} alt={`${i + 1}`} style={{ aspectRatio: side ? 3 / 4 : theme.aspect }} />
                  {order >= 0 && <span className={styles.order}>{order + 1}</span>}
                </button>
                <button type="button" className={styles.retake} onClick={() => onRetake(i)}>{t.retake}</button>
              </li>
            );
          })}
        </ul>
        <div className={styles.actions}>
          <button type="button" className="btn btnRed" disabled={picks.length !== theme.cuts} onClick={onNext}>
            {side ? t.makeLink : t.next}
          </button>
          <button type="button" className="linkBtn" onClick={onReshoot}>{t.reshootAll}</button>
        </div>
      </div>
    </section>
  );
}
