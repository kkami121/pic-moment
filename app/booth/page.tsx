import Booth from "@/components/Booth";
import { THEMES } from "@/lib/themes";

export default async function BoothPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { mode, theme } = await searchParams;
  const half = mode === "half";
  const initial = THEMES.find((t) => t.id === theme)?.id ?? null;
  return <main><Booth key={`${half}-${initial}`} half={half} initialTheme={initial} /></main>;
}
