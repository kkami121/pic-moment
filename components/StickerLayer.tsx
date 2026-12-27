"use client";

import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import { useT } from "@/lib/localeContext";
import { stickerUrl, type Sticker } from "@/lib/stickers";
import styles from "./StickerLayer.module.css";

type Props = {
  stickers: Sticker[];
  active: string | null;
  onActive: (id: string | null) => void;
  onChange: (update: (all: Sticker[]) => Sticker[]) => void;
};
const clamp = (v: number) => Math.min(1, Math.max(0, v));

/** 인화지 위에서 스티커를 끌어 옮기는 층. 저장할 때는 compose가 같은 좌표로 그립니다. */
export default function StickerLayer({ stickers, active, onActive, onChange }: Props) {
  const t = useT();
  const ref = useRef<HTMLDivElement>(null);
  const move = (id: string, dx: number, dy: number) =>
    onChange((all) => all.map((s) => (s.id === id ? { ...s, x: clamp(s.x + dx), y: clamp(s.y + dy) } : s)));

  const drag = (e: PointerEvent, id: string) => {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const box = ref.current!.getBoundingClientRect();
    move(id, e.movementX / box.width, e.movementY / box.height);
  };
  const key = (e: KeyboardEvent, id: string) => {
    const step = { ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, -0.01], ArrowDown: [0, 0.01] }[e.key];
    if (step) {
      e.preventDefault();
      move(id, step[0]!, step[1]!);
    } else if (e.key === "Delete" || e.key === "Backspace") {
      onChange((all) => all.filter((s) => s.id !== id));
      onActive(null);
    }
  };

  return (
    <div ref={ref} className={styles.layer} onPointerDown={(e) => e.target === e.currentTarget && onActive(null)}>
      {stickers.map((s) => (
        <button
          key={s.id} type="button" className={styles.sticker} aria-label={`${t.stickerLabel} ${s.kind}`} data-active={s.id === active}
          style={{ left: `${s.x * 100}%`, top: `${s.y * 100}%`, width: `${s.size * 100}cqmin`, transform: `translate(-50%, -50%) rotate(${s.rot}deg)` }}
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); onActive(s.id); }}
          onPointerMove={(e) => drag(e, s.id)}
          onFocus={() => onActive(s.id)}
          onKeyDown={(e) => key(e, s.id)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={stickerUrl(s.kind)} alt="" draggable={false} />
        </button>
      ))}
    </div>
  );
}
