"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { deleteAlbum, listAlbum, listMyHalves, removeMyHalf, type AlbumItem } from "@/lib/db";
import { dateText } from "@/lib/date";
import { fetchHalf, HalfError, type HalfInfo } from "@/lib/halves";
import { useLocale, useT } from "@/lib/localeContext";
import { getTheme, localName } from "@/lib/themes";
import styles from "./Album.module.css";

type Print = AlbumItem & { url: string };

export default function Album() {
  const t = useT();
  const locale = useLocale();
  const [prints, setPrints] = useState<Print[] | null>(null);
  const [halves, setHalves] = useState<HalfInfo[]>([]);

  useEffect(() => {
    let urls: string[] = [];
    let cancelled = false;
    listAlbum()
      .catch(() => [] as AlbumItem[])
      .then((items) => {
        if (cancelled) return;
        const next = items.map((i) => ({ ...i, url: URL.createObjectURL(i.image) }));
        urls = next.map((n) => n.url);
        setPrints(next);
      });
    void Promise.all(
      listMyHalves().map((h) =>
        fetchHalf(h.id).catch((e) => {
          if (e instanceof HalfError && e.status === 404) removeMyHalf(h.id); // 보관 기간이 끝난 링크
          return null;
        })
      )
    ).then((all) => !cancelled && setHalves(all.filter((h) => h !== null)));
    return () => {
      cancelled = true;
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  const remove = async (id: string) => {
    await deleteAlbum(id);
    setPrints((prev) => prev?.filter((p) => p.id !== id) ?? null);
  };

  return (
    <section className={styles.album}>
      <h1>{t.albumTitle}</h1>
      <p className={styles.sub}>{t.albumDesc}</p>

      {halves.length > 0 && (
        <div className={styles.halves}>
          <h2>{t.halvesTitle}</h2>
          <ul>
            {halves.map((h) => (
              <li key={h.id}>
                <Link href={`/half/${h.id}`}>
                  <span>{h.note || localName(getTheme(h.themeId).name, locale)}</span>
                  <span>{dateText(h.createdAt)}</span>
                  <strong data-done={h.complete}>{h.complete ? t.halfDone : t.halfWaiting}</strong>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {prints?.length === 0 && (
        <div className={styles.empty}>
          <p>{t.albumEmpty}</p>
        </div>
      )}
      <ul className={styles.prints}>
        {prints?.map((p) => (
          <li key={p.id}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.url} alt={`${localName(getTheme(p.themeId).name, locale)} ${dateText(p.createdAt)}`} />
            <p>{dateText(p.createdAt)}</p>
            <div>
              <a className="linkBtn" href={p.url} download={`pic-moment_${dateText(p.createdAt).replaceAll(".", "")}_${p.themeId}.jpg`}>{t.saveJpg}</a>
              <button type="button" className="linkBtn" onClick={() => void remove(p.id)}>{t.remove}</button>
            </div>
          </li>
        ))}
      </ul>
      {prints && (
        <div className={styles.foot}>
          <Link href="/booth" className="btn btnRed">{t.soloCta}</Link>
          <Link href="/" className="btn">{t.goHome}</Link>
        </div>
      )}
    </section>
  );
}
