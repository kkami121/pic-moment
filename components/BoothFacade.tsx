"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { dateText } from "@/lib/date";
import { useT } from "@/lib/localeContext";
import PencilToggle from "./PencilToggle";
import styles from "./BoothFacade.module.css";

/** 커튼이 둘 달린 부스. 혼자면 한쪽, 둘이면 양쪽 커튼이 열립니다. */
export default function BoothFacade() {
  const t = useT();
  const router = useRouter();
  const [together, setTogether] = useState(false);
  const [open, setOpen] = useState(false);
  const [today, setToday] = useState("");
  const [entering, setEntering] = useState(false);
  const target = together ? "/booth?mode=half" : "/booth";

  useEffect(() => {
    setToday(dateText(Date.now())); // 서버와 시간대가 다를 수 있어 브라우저에서 찍습니다.
    const timer = setTimeout(() => setOpen(true), 350);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => router.prefetch(target), [router, target]);

  const enter = () => {
    if (entering) return;
    setEntering(true);
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setTimeout(() => router.push(target), still ? 0 : 750);
  };

  return (
    <section className={styles.hero}>
      <div className={styles.text}>
        <h1>{t.heroTitle}</h1>
        <p>{together ? t.duoDesc : t.heroDesc}</p>
        <PencilToggle
          value={together ? "two" : "one"} onChange={(v) => setTogether(v === "two")}
          options={[["one", t.modeSolo], ["two", t.modeTogether]]}
        />
        <div className={styles.go}>
          <button type="button" className={styles.ticket} data-torn={entering} onClick={enter}>
            <span className={styles.main}>
              <small aria-hidden>pic moment</small>
              {t.soloCta}
              <small aria-hidden>{today}</small>
            </span>
            <span className={styles.stub} data-two={together} aria-hidden>{together ? t.modeTogether : t.modeSolo}</span>
          </button>
          <Link href="/album" className={styles.print}>
            <Image src="/samples/album-strip.jpg" alt="" width={450} height={108} priority sizes="160px" />
            {t.navAlbum}
          </Link>
        </div>
      </div>

      <div className={styles.stage}>
        <div className={styles.booth} data-entering={entering}>
          <div className={styles.sign} aria-hidden><span>pic moment</span></div>
          <div className={styles.body}>
            <div className={styles.side} aria-hidden>
              <div className={styles.window}>
                <Image src="/samples/raw.jpg" alt="" width={318} height={1300} priority sizes="90px" />
                <Image src="/samples/oldstrip.jpg" alt="" width={264} height={1300} priority sizes="80px" />
              </div>
              <div className={styles.outlet}>
                <Image src="/samples/leak.jpg" alt="" width={433} height={1300} sizes="80px" />
              </div>
            </div>
            <button type="button" className={styles.door} onClick={enter} aria-label={t.stepIn}>
              <span className={styles.seat} data-open={open && !entering}>
                <Image src="/samples/seat-left.jpg" alt="" width={560} height={900} priority sizes="240px" />
                <span className={styles.curtain} />
              </span>
              <span className={styles.seat} data-open={open && together && !entering}>
                <Image src="/samples/seat-right.jpg" alt="" width={560} height={900} priority sizes="240px" />
                <span className={styles.curtain} />
              </span>
            </button>
          </div>
        </div>
        <p className={styles.step} aria-hidden>{t.stepIn}</p>
      </div>
    </section>
  );
}
