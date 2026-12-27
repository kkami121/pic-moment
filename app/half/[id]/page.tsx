import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import HalfRoom from "@/components/HalfRoom";
import { getHalf } from "@/lib/server/halves";
import { getTranslations } from "@/lib/translations/index";

export async function generateMetadata(): Promise<Metadata> {
  const t = getTranslations((await cookies()).get("NEXT_LOCALE")?.value ?? "ko");
  // 미리보기에는 실제 사진 대신 샘플 이미지만 노출합니다.
  return {
    title: `${t.inviteTitle} | pic moment`,
    robots: { index: false, follow: false },
    openGraph: { title: t.inviteTitle, description: t.duoDesc.replaceAll("\n", " "), images: ["/samples/duo-left.jpg"] }
  };
}

export default async function HalfPage({ params }: { params: Promise<{ id: string }> }) {
  const half = await getHalf((await params).id);
  if (!half) notFound();
  return <main><HalfRoom key={half.id} initial={half} /></main>;
}
