"use client";

import { useEffect, useRef, useState } from "react";
import { compose } from "@/lib/compose";
import { CASTING, cutModel, drawSeat, drawSticker } from "@/lib/sample";
import { STICKERS } from "@/lib/stickers";
import { THEMES } from "@/lib/themes";

const JOBS = [
  ...THEMES.map((theme) => ({ name: theme.id, theme, mode: "solo" as const })),
  ...(["duo", "duo-left"] as const).map((mode) => ({ name: mode, theme: THEMES.find((t) => t.id === "raw")!, mode }))
];

const CUTOUTS = [
  { name: "seat-left", photo: true, draw: () => drawSeat("left") },
  { name: "seat-right", photo: true, draw: () => drawSeat("right") },
  ...STICKERS.map((kind) => ({ name: `sticker-${kind}`, photo: false, draw: async () => drawSticker(kind) }))
];

export default function SampleSheet() {
  const refs = useRef<(HTMLCanvasElement | null)[]>([]);
  const [done, setDone] = useState(false);

  useEffect(() => {
    void (async () => {
      for (const [i, { theme, mode }] of JOBS.entries()) {
        const { sheet, poses } = CASTING[theme.id]!;
        const duo = mode !== "solo";
        const layout = duo ? theme.duo! : theme.solo;
        const long = Math.max(layout.w, layout.h);
        await compose(refs.current[i]!, {
          theme, paper: theme.papers[0]!, duo, scale: 1300 / long,
          cuts: await Promise.all(
            poses.map(async (pose, n) =>
              duo
                ? { left: await cutModel("halves", n, 0.75), right: mode === "duo" ? await cutModel("halves", n + 4, 0.75) : undefined }
                : { full: await cutModel(sheet, pose, theme.aspect) }
            )
          )
        });
      }
      for (const [i, { draw }] of CUTOUTS.entries()) {
        const art = await draw();
        const target = refs.current[JOBS.length + i]!;
        target.width = art.width;
        target.height = art.height;
        target.getContext("2d")!.drawImage(art, 0, 0);
      }
      setDone(true);
    })();
  }, []);

  return (
    <main id="samples" data-done={done} style={{ display: "flex", flexWrap: "wrap", gap: 24, padding: 24, background: "#777" }}>
      {JOBS.map((job, i) => (
        <canvas key={job.name} data-name={job.name} ref={(el) => { refs.current[i] = el; }} style={{ height: 520 }} />
      ))}
      {CUTOUTS.map((job, i) => (
        <canvas key={job.name} data-name={job.name} data-alpha={job.photo ? undefined : true} ref={(el) => { refs.current[JOBS.length + i] = el; }} style={{ height: 300 }} />
      ))}
    </main>
  );
}
