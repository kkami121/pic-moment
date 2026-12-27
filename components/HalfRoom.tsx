"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { loadImage, type Cut, type Img } from "@/lib/compose";
import { dateText } from "@/lib/date";
import { listMyHalves, removeMyHalf, type Shot } from "@/lib/db";
import { fetchHalf, HALF_CUTS, HalfError, joinHalf, photoUrl, removeHalf, type HalfInfo } from "@/lib/halves";
import { useT } from "@/lib/localeContext";
import { getTheme } from "@/lib/themes";
import Darkroom from "./Darkroom";
import Shooter from "./Shooter";
import StripCanvas from "./StripCanvas";
import styles from "./Room.module.css";

const ALL = Array.from({ length: HALF_CUTS }, (_, i) => i);
const loadSide = (id: string, who: "a" | "b") => Promise.all(ALL.map((i) => loadImage(photoUrl(id, who, i))));

export default function HalfRoom({ initial }: { initial: HalfInfo }) {
  const t = useT();
  const router = useRouter();
  const [info, setInfo] = useState(initial);
  const [ownerKey, setOwnerKey] = useState<string | null>(null);
  const [host, setHost] = useState<Img[] | null>(null);
  const [guest, setGuest] = useState<(Img | undefined)[]>([]);
  const [shots, setShots] = useState<Shot[]>([]);
  const [shooting, setShooting] = useState<number[] | null>(null);
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const theme = getTheme(info.themeId);
  const paper = theme.papers.find((p) => p.id === info.paperId) ?? theme.papers[0]!;
  const other = info.side === "left" ? "right" : "left";
  const { id, complete } = info;

  useEffect(() => {
    setOwnerKey(listMyHalves().find((h) => h.id === id)?.ownerKey ?? null);
    setLink(window.location.href);
    loadSide(id, "a").then(setHost, () => setError(t.renderFailed));
  }, [id, t.renderFailed]);

  useEffect(() => {
    if (complete) loadSide(id, "b").then(setGuest, () => setError(t.renderFailed));
  }, [id, complete, t.renderFailed]);

  // 만든 사람이 기다리는 동안 완성 여부를 확인합니다.
  useEffect(() => {
    if (!ownerKey || complete) return;
    const timer = setInterval(() => {
      if (!document.hidden) fetchHalf(id).then(setInfo, () => undefined);
    }, 8000);
    return () => clearInterval(timer);
  }, [ownerKey, complete, id]);

  const cuts = useMemo<Cut[]>(
    () => ALL.map((i) => ({ [info.side]: host?.[i], [other]: guest[i] })),
    [host, guest, info.side, other]
  );

  const onShot = useCallback((i: number, shot: Shot) => {
    setShots((prev) => { const next = [...prev]; next[i] = shot; return next; });
    void loadImage(shot.blob).then((img) => setGuest((prev) => { const next = [...prev]; next[i] = img; return next; }));
  }, []);

  const finish = async () => {
    setBusy(true);
    setError("");
    try {
      setInfo(await joinHalf(id, shots.map((s) => s.blob)));
    } catch (e) {
      const status = e instanceof HalfError ? e.status : 0;
      if (status === 409) {
        setError(t.takenError);
        setShots([]);
        setGuest([]);
        await fetchHalf(id).then(setInfo, () => undefined);
      } else setError(status === 404 ? t.missingDesc : status === 429 ? t.tooMany : t.uploadFailed);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!ownerKey || !window.confirm(t.deleteConfirm)) return;
    try {
      await removeHalf(id, ownerKey);
      removeMyHalf(id);
      router.push("/album");
    } catch {
      setError(t.uploadFailed);
    }
  };

  const shareLink = async () => {
    try {
      if (navigator.share) await navigator.share({ title: "pic moment", text: t.inviteTitle, url: link });
      else await copy();
    } catch {
      /* 공유창을 닫은 경우 */
    }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      (document.getElementById("half-link") as HTMLInputElement | null)?.select();
    }
  };

  const kept = <p className={styles.sub}>{t.keptUntil.replace("{date}", dateText(info.expiresAt))}</p>;
  const ownerTools = ownerKey && <button type="button" className="linkBtn" onClick={() => void remove()}>{t.deleteHalf}</button>;

  if (shooting && host) {
    return (
      <Shooter
        key={shooting.join()} indices={shooting} aspect={3 / 4} looks={theme.looks}
        half={{ side: other, partner: host }} onShot={onShot} onDone={() => setShooting(null)}
      />
    );
  }

  if (complete) {
    if (!host || guest.length !== HALF_CUTS) {
      return <div className={styles.center}><p role="status">{error || t.printing}</p></div>;
    }
    return (
      <>
        {error && <p className="notice" role="alert">{error}</p>}
        <Darkroom
          title={t.completeTitle} sub={t.completeDesc} theme={theme} paperId={paper.id} cuts={cuts} duo
          initialText={info.note} createdAt={info.createdAt} albumId={`half-${id}`}
          footer={<>{kept}<div className={styles.actions}>{ownerTools}</div></>}
        />
      </>
    );
  }

  const reviewing = shots.filter(Boolean).length === HALF_CUTS;
  return (
    <section className={styles.room}>
      <div className={styles.table}>
        {host && <StripCanvas className={styles.strip} label={t.inviteTitle} theme={theme} paper={paper} cuts={cuts} duo text={info.note} />}
      </div>
      <div className={styles.panel}>
        {ownerKey ? (
          <>
            <h1>{t.waitingTitle}</h1>
            <p className={styles.sub}>{t.waitingDesc}</p>
            <input id="half-link" className={styles.linkRow} readOnly value={link} aria-label={t.copyLink} onFocus={(e) => e.target.select()} />
            <div className={styles.actions}>
              <button type="button" className="btn btnRed" onClick={() => void shareLink()}>{t.share}</button>
              <button type="button" className="btn" onClick={() => void copy()}>{copied ? t.linkCopied : t.copyLink}</button>
              {ownerTools}
            </div>
            {kept}
          </>
        ) : reviewing ? (
          <>
            <h1>{t.reviewTitle}</h1>
            <p className={styles.sub}>{t.reviewDesc}</p>
            <div className={styles.field}>
              <h2>{t.retake}</h2>
              <div className={styles.choices}>
                {ALL.map((i) => (
                  <button key={i} type="button" disabled={busy} onClick={() => setShooting([i])}>{i + 1}</button>
                ))}
              </div>
            </div>
            <div className={styles.actions}>
              <button type="button" className="btn btnRed" disabled={busy} onClick={() => void finish()}>{busy ? t.uploading : t.finishHalf}</button>
            </div>
          </>
        ) : (
          <>
            <h1>{t.inviteTitle}</h1>
            {info.note && <p className={styles.quote}>{info.note}</p>}
            <p className={styles.sub}>{t.inviteDesc}</p>
            <div className={styles.actions}>
              <button type="button" className="btn btnRed" disabled={!host} onClick={() => setShooting(ALL)}>{t.joinStart}</button>
              <Link href="/" className="linkBtn">pic moment</Link>
            </div>
          </>
        )}
        {error && <p className="notice" role="alert">{error}</p>}
      </div>
    </section>
  );
}
