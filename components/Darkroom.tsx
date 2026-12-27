"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { toBlob } from "@/lib/camera";
import { compose, toPrintSheet, toStory, type Cut } from "@/lib/compose";
import { dateText } from "@/lib/date";
import { saveAlbum, type Shot } from "@/lib/db";
import { useLocale, useT } from "@/lib/localeContext";
import { LOOK_LIST } from "@/lib/looks";
import { makeMotion, motionType } from "@/lib/motion";
import { DUO_THEMES, localName, THEMES, type Theme } from "@/lib/themes";
import { stickerUrl, STICKERS, type Sticker, type StickerKind } from "@/lib/stickers";
import StickerLayer from "./StickerLayer";
import StripCanvas from "./StripCanvas";
import styles from "./Room.module.css";

type Props = {
  title: string;
  sub?: string;
  theme: Theme;
  paperId?: string;
  cuts: Cut[];
  shots?: Shot[]; // 움직이는 네컷용 (혼자 찍은 경우)
  duo?: boolean;
  initialText?: string;
  initialLook?: string;
  createdAt: number;
  albumId: string;
  footer?: ReactNode;
};

function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export default function Darkroom({ title, sub, theme: first, paperId, cuts, shots, duo, initialText = "", initialLook = "", createdAt, albumId, footer }: Props) {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const id = useId();
  const [theme, setTheme] = useState(first);
  const [paper, setPaper] = useState(first.papers.find((p) => p.id === paperId) ?? first.papers[0]!);
  const [lookId, setLookId] = useState(initialLook);
  const [text, setText] = useState(initialText);
  const [withDate, setWithDate] = useState(true);
  const [printing, setPrinting] = useState(true);
  const [left, setLeft] = useState(3);
  const [stickers, setStickers] = useState<Sticker[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const zoomRef = useRef<HTMLDialogElement>(null);
  const [zoomUrl, setZoomUrl] = useState("");
  const [busy, setBusy] = useState<"" | "save" | "motion">("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [canMove, setCanMove] = useState(false);
  const [canShare, setCanShare] = useState(false);
  const albumTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // 컷 수가 같은 테마끼리는 찍은 뒤에도 바꿀 수 있습니다.
  const options = duo ? DUO_THEMES : THEMES.filter((x) => x.cuts === first.cuts);
  const date = withDate ? dateText(createdAt) : undefined;
  const settings = { theme, paper, lookId, text, date, duo };

  useEffect(() => {
    setCanMove(!!shots?.some((s) => s.frames.length > 1) && !!motionType());
    setCanShare(!!navigator.canShare?.({ files: [new File(["x"], "x.jpg", { type: "image/jpeg" })] }));
  }, [shots]);

  useEffect(() => {
    if (!printing) return;
    const timer = setInterval(() => setLeft((n) => Math.max(1, n - 1)), 1100);
    return () => clearInterval(timer);
  }, [printing]);
  useEffect(() => () => URL.revokeObjectURL(zoomUrl), [zoomUrl]);

  const keep = async () => {
    const canvas = document.createElement("canvas");
    await compose(canvas, { ...settings, cuts, stickers });
    await saveAlbum({ id: albumId, themeId: theme.id, createdAt, image: await toBlob(canvas, "image/jpeg", 0.92) });
    setSaved(true);
  };
  const keepRef = useRef(keep);
  keepRef.current = keep;

  // 톤, 문구, 스티커를 바꿀 때마다 사진함의 같은 항목을 새로 고칩니다.
  useEffect(() => {
    if (printing) return;
    clearTimeout(albumTimer.current);
    albumTimer.current = setTimeout(async () => {
      try {
        await keepRef.current();
      } catch {
        setSaved(false); // 시크릿 모드처럼 저장이 막힌 환경
      }
    }, 700);
    return () => clearTimeout(albumTimer.current);
  }, [printing, theme, paper, lookId, text, date, duo, cuts, stickers, albumId, createdAt]);

  const addSticker = (kind: StickerKind) => {
    const n = stickers.length;
    const sticker: Sticker = { id: `${Date.now()}`, kind, x: 0.3 + ((n * 37) % 45) / 100, y: 0.2 + ((n * 23) % 60) / 100, size: 0.3, rot: (n % 2 ? 1 : -1) * 8 };
    setStickers([...stickers, sticker]);
    setActive(sticker.id);
  };
  const editSticker = (change: Partial<Sticker>) => setStickers((all) => all.map((x) => (x.id === active ? { ...x, ...change } : x)));
  const current = stickers.find((x) => x.id === active);

  const render = async () => {
    const canvas = document.createElement("canvas");
    await compose(canvas, { ...settings, cuts, stickers, scale: 2 }); // 600dpi
    return canvas;
  };
  const name = (ext: string, suffix = "") => `pic-moment_${dateText(createdAt).replaceAll(".", "")}_${theme.id}${suffix}.${ext}`;
  const work = async (kind: "save" | "motion", job: () => Promise<void>) => {
    setBusy(kind);
    setError("");
    try {
      await job();
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) setError(t.saveFailed);
    } finally {
      setBusy("");
    }
  };
  const save = (type: "png" | "jpeg") =>
    work("save", async () => download(await toBlob(await render(), `image/${type}`, 0.95), name(type === "png" ? "png" : "jpg")));
  const saveSheet = () =>
    work("save", async () => download(await toBlob(toPrintSheet(await render()), "image/jpeg", 0.95), name("jpg", "_4x6")));
  const saveStory = () =>
    work("save", async () => download(await toBlob(toStory(await render()), "image/jpeg", 0.93), name("jpg", "_story")));
  const zoom = () =>
    work("save", async () => {
      setZoomUrl(URL.createObjectURL(await toBlob(await render(), "image/jpeg", 0.92)));
      zoomRef.current?.showModal();
    });
  const saveMotion = () =>
    work("motion", async () => {
      const video = await makeMotion({ ...settings, stickers }, shots!);
      download(video, name(video.type.includes("mp4") ? "mp4" : "webm"));
    });
  // 방금 바꾼 내용까지 담은 뒤에 사진함으로 넘어갑니다.
  const openAlbum = () =>
    work("save", async () => {
      clearTimeout(albumTimer.current);
      await keep();
      router.push("/album");
    });
  const share = () =>
    work("save", async () => {
      const file = new File([await toBlob(await render(), "image/jpeg", 0.95)], name("jpg"), { type: "image/jpeg" });
      await navigator.share({ files: [file] });
    });

  return (
    <section className={styles.room}>
      <div className={styles.table}>
        <div className={styles.machine}>
          <p className={styles.plaque}>
            {t.deliveredHere} <span>{printing ? t.inSeconds.replace("{n}", String(left)) : "↓"}</span>
          </p>
          <div className={styles.slot} data-printing={printing}>
            <div className={styles.feed} onAnimationEnd={() => setPrinting(false)}>
              <StripCanvas className={styles.strip} label={title} {...settings} cuts={cuts} onError={() => setError(t.renderFailed)} />
              {!printing && <StickerLayer stickers={stickers} active={active} onActive={setActive} onChange={setStickers} />}
            </div>
          </div>
          <button type="button" className={styles.zoomBtn} disabled={printing || !!busy} onClick={zoom}>{t.zoomIn}</button>
        </div>
      </div>
      <dialog ref={zoomRef} className={styles.zoom} onClick={() => zoomRef.current?.close()}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {zoomUrl && <img src={zoomUrl} alt={title} />}
        <button type="button" className="btn">{t.close}</button>
      </dialog>

      <div className={styles.panel}>
        <h1 aria-live="polite">{printing ? t.printing : title}</h1>
        {sub && <p className={styles.sub}>{sub}</p>}

        <div className={styles.field}>
          <h2>{t.toneLabel}</h2>
          <div className={styles.choices}>
            <button type="button" aria-pressed={!lookId} onClick={() => setLookId("")}>{t.toneAuto}</button>
            {LOOK_LIST.map((look) => (
              <button key={look.id} type="button" aria-pressed={lookId === look.id} onClick={() => setLookId(look.id)}>
                {localName(look.name, locale)}
              </button>
            ))}
          </div>
        </div>

        {options.length > 1 && (
          <div className={styles.field}>
            <h2>{t.themeLabel}</h2>
            <div className={styles.choices}>
              {options.map((x) => (
                <button key={x.id} type="button" aria-pressed={theme.id === x.id} onClick={() => { setTheme(x); setPaper(x.papers[0]!); }}>
                  {localName(x.name, locale)}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className={styles.field}>
          <h2>{t.paperLabel}</h2>
          <div className={styles.papers}>
            {theme.papers.map((p, i) => (
              <button
                key={p.id} type="button" aria-pressed={paper.id === p.id} aria-label={`${t.paperLabel} ${i + 1}`} onClick={() => setPaper(p)}
                style={{ background: p.alt ? `linear-gradient(135deg, ${p.bg} 50%, ${p.alt} 50%)` : p.bg }}
              />
            ))}
          </div>
        </div>

        <div className={styles.field}>
          <h2><label htmlFor={id}>{t.textLabel}</label></h2>
          <input id={id} className={styles.text} value={text} maxLength={80} placeholder={theme.defaultText || t.textPlaceholder} onChange={(e) => setText(e.target.value)} />
          <label className={styles.check}>
            <input type="checkbox" className="switch" checked={withDate} onChange={(e) => setWithDate(e.target.checked)} /> {t.dateLabel}
          </label>
        </div>

        <div className={styles.field}>
          <h2>{t.stickerLabel}</h2>
          <div className={styles.stickers}>
            {STICKERS.map((kind) => (
              <button key={kind} type="button" disabled={printing} aria-label={`${t.stickerLabel} ${kind}`} onClick={() => addSticker(kind)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={stickerUrl(kind)} alt="" />
              </button>
            ))}
          </div>
          {current ? (
            <div className={styles.choices}>
              <button type="button" onClick={() => editSticker({ size: Math.min(0.9, current.size * 1.15) })}>{t.bigger}</button>
              <button type="button" onClick={() => editSticker({ size: Math.max(0.1, current.size / 1.15) })}>{t.smaller}</button>
              <button type="button" onClick={() => editSticker({ rot: current.rot + 15 })}>{t.rotate}</button>
              <button type="button" onClick={() => { setStickers(stickers.filter((x) => x.id !== active)); setActive(null); }}>{t.remove}</button>
            </div>
          ) : (
            <p className={styles.hint}>{t.stickerHint}</p>
          )}
        </div>

        {error && <p className="notice" role="alert">{error}</p>}
        <div className={styles.saves}>
          <button type="button" className="btn btnRed" disabled={!!busy} onClick={() => save("jpeg")}>{t.saveJpg}</button>
          <button type="button" className="btn" disabled={!!busy} onClick={() => save("png")}>{t.savePng}</button>
          <button type="button" className="btn" disabled={!!busy} onClick={saveSheet} title={t.saveSheetHint}>{t.saveSheet}</button>
          <button type="button" className="btn" disabled={!!busy} onClick={saveStory}>{t.saveStory}</button>
          {canMove && (
            <button type="button" className="btn" disabled={!!busy} onClick={saveMotion}>{busy === "motion" ? t.motionMaking : t.saveMotion}</button>
          )}
          {canShare && <button type="button" className="btn" disabled={!!busy} onClick={share}>{t.share}</button>}
        </div>
        {!printing && (
          <div className={styles.keep}>
            <p role="status">{saved && t.savedToAlbum}</p>
            <button type="button" className="btn" disabled={!!busy} onClick={openAlbum}>{t.navAlbum}</button>
          </div>
        )}
        {footer}
      </div>
    </section>
  );
}
