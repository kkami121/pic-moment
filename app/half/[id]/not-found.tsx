import Link from "next/link";
import { cookies } from "next/headers";
import { getTranslations } from "@/lib/translations/index";
import styles from "@/components/Room.module.css";

export default async function HalfNotFound() {
  const t = getTranslations((await cookies()).get("NEXT_LOCALE")?.value ?? "ko");
  return (
    <main className={styles.center}>
      <h1>{t.missingTitle}</h1>
      <p>{t.missingDesc}</p>
      <Link href="/booth?mode=half" className="btn btnRed">{t.setupDuoTitle}</Link>
    </main>
  );
}
