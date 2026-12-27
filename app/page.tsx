import Image from "next/image";
import Link from "next/link";
import { cookies } from "next/headers";
import BoothFacade from "@/components/BoothFacade";
import ThemeGallery from "@/components/ThemeGallery";
import { THEMES } from "@/lib/themes";
import { getTranslations } from "@/lib/translations/index";
import styles from "./page.module.css";

export default async function HomePage() {
  const locale = (await cookies()).get("NEXT_LOCALE")?.value ?? "ko";
  const t = getTranslations(locale);

  return (
    <main>
      <BoothFacade />

      <section className={styles.section}>
        <h2>{t.themesTitle}</h2>
        <p className={styles.lead}>{t.themesDesc}</p>
        <ThemeGallery
          themes={THEMES}
          scroll
          locale={locale}
          cutsLabel={t.cutsLabel}
          wrap={(theme, className, content) => (
            <Link href={`/booth?theme=${theme.id}`} className={className}>{content}</Link>
          )}
        />
      </section>

      <section className={styles.duo}>
        <div className={styles.duoText}>
          <h2>{t.duoTitle}</h2>
          <p>{t.duoDesc}</p>
          <ol>
            <li>{t.duoStep1}</li>
            <li>{t.duoStep2}</li>
            <li>{t.duoStep3}</li>
          </ol>
          <Link href="/booth?mode=half" className="btn btnRed">{t.duoCta}</Link>
        </div>
        <div className={styles.duoArt} aria-hidden>
          <Image src="/samples/duo-left.jpg" alt="" width={453} height={1300} sizes="260px" />
          <Image src="/samples/duo.jpg" alt="" width={453} height={1300} sizes="260px" />
        </div>
      </section>

      <footer className={styles.footer}>
        <p>{t.privacyText}</p>
      </footer>
    </main>
  );
}
