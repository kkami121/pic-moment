"use client";

import { useEffect, useRef } from "react";
import { compose, type ComposeOptions } from "@/lib/compose";

type Props = Omit<ComposeOptions, "seed"> & { className?: string; label: string; onRender?: (c: HTMLCanvasElement) => void; onError?: () => void };

/** 옵션이 바뀔 때마다 다시 합성합니다. 화면 밖 캔버스에 그린 뒤 옮겨서 깜박임이 없습니다. */
export default function StripCanvas({ className, label, onRender, onError, ...o }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const callbacks = useRef({ onRender, onError });
  callbacks.current = { onRender, onError };
  const { theme, paper, cuts, duo, lookId, text, date, scale } = o;

  useEffect(() => {
    let cancelled = false;
    const work = document.createElement("canvas");
    compose(work, { theme, paper, cuts, duo, lookId, text, date, scale })
      .then(() => {
        const canvas = ref.current;
        if (cancelled || !canvas) return;
        canvas.width = work.width;
        canvas.height = work.height;
        canvas.getContext("2d")!.drawImage(work, 0, 0);
        callbacks.current.onRender?.(canvas);
      })
      .catch(() => !cancelled && callbacks.current.onError?.());
    return () => {
      cancelled = true;
    };
  }, [theme, paper, cuts, duo, lookId, text, date, scale]);

  return <canvas ref={ref} className={className} role="img" aria-label={label} />;
}
