import styles from "./PencilToggle.module.css";

type Props<T extends string> = { label?: string; value: T; options: readonly (readonly [T, string])[]; onChange: (value: T) => void };

// 손으로 그린 동그라미. 칸마다 모양이 조금씩 다릅니다.
const LOOPS = [
  "M92 9C62 1 20 4 8 21C-3 39 22 52 58 52C96 52 118 41 113 25C108 9 72 3 40 9",
  "M30 8C64 0 108 5 113 24C117 43 88 53 54 51C20 50 1 38 7 22C14 7 54 3 88 12",
  "M76 5C38 0 4 12 6 30C9 48 46 54 78 50C108 46 121 32 109 17C98 5 60 4 28 13"
];

/** 밀착인화지에서 고른 컷에 색연필로 표시하듯 고릅니다. */
export default function PencilToggle<T extends string>({ label, value, options, onChange }: Props<T>) {
  return (
    <div className={styles.row} role="group" aria-label={label}>
      {options.map(([id, text], i) => (
        <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)}>
          <svg viewBox="0 0 120 56" preserveAspectRatio="none" aria-hidden><path pathLength={1} d={LOOPS[i % LOOPS.length]} /></svg>
          {text}
        </button>
      ))}
    </div>
  );
}
