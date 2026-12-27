import Image from "next/image";
import type { ReactNode } from "react";
import { localName, type Theme } from "@/lib/themes";
import styles from "./ThemeGallery.module.css";

type Props = {
  themes: Theme[];
  locale: string;
  cutsLabel: string;
  /** 좁은 화면에서 옆으로 넘겨 보기 */
  scroll?: boolean;
  wrap: (theme: Theme, className: string, content: ReactNode) => ReactNode;
};

/** 테마를 실제 인화물 비율 그대로 늘어놓습니다. */
export default function ThemeGallery({ themes, locale, cutsLabel, scroll, wrap }: Props) {
  return (
    <ul className={`${styles.gallery} ${scroll ? styles.scroll : ""}`}>
      {themes.map((theme) => {
        const { w, h } = theme.solo;
        const s = 1300 / Math.max(w, h);
        return (
          <li key={theme.id} style={{ "--ratio": w / h } as React.CSSProperties}>
            {wrap(
              theme,
              styles.item!,
              <>
                <Image src={`/samples/${theme.id}.jpg`} alt="" width={Math.round(w * s)} height={Math.round(h * s)} sizes="(max-width: 700px) 90vw, 560px" />
                <span className={styles.name}>{localName(theme.name, locale)}</span>
                <span className={styles.cuts}>{cutsLabel.replace("{n}", String(theme.cuts))}</span>
              </>
            )}
          </li>
        );
      })}
    </ul>
  );
}
