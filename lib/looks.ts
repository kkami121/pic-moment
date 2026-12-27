/** 사진의 톤(필름 룩). 촬영 화면과 최종 인화가 같은 값을 사용합니다. */
export type Look = {
  id: string;
  name: { ko: string; en: string };
  sat: number; // 0이면 흑백
  mix: [number, number, number]; // 흑백 변환 시 채널 비율
  exposure: number;
  contrast: number; // S커브 강도
  shadow: [number, number, number]; // 어두운 영역 색 (필름 베이스)
  highlight: [number, number, number]; // 밝은 영역 색
  fade: number; // 검정이 들뜨는 정도
  glow: number; // 플래시 번짐
  vignette: number;
  grain: number;
};

const PAN: [number, number, number] = [0.42, 0.46, 0.12]; // 피부가 밝게 나오는 비율

export const LOOKS = {
  silver: {
    id: "silver", name: { ko: "실버 흑백", en: "Silver B&W" },
    sat: 0, mix: PAN, exposure: 1.1, contrast: 0.72,
    shadow: [0.1, 0.09, 0.08], highlight: [1, 0.985, 0.955], fade: 0.25, glow: 0.22, vignette: 0.42, grain: 0.085
  },
  soft: {
    id: "soft", name: { ko: "소프트 그레이", en: "Soft gray" },
    sat: 0, mix: PAN, exposure: 1.06, contrast: 0.22,
    shadow: [0.1, 0.1, 0.1], highlight: [0.95, 0.95, 0.95], fade: 0.5, glow: 0.16, vignette: 0.06, grain: 0.03
  },
  sepia: {
    id: "sepia", name: { ko: "1960 세피아", en: "1960 sepia" },
    sat: 0, mix: [0.3, 0.55, 0.15], exposure: 1.14, contrast: 0.62,
    shadow: [0.16, 0.12, 0.09], highlight: [0.98, 0.94, 0.87], fade: 0.42, glow: 0.3, vignette: 0.3, grain: 0.075
  },
  flash: {
    id: "flash", name: { ko: "다이렉트 플래시", en: "Direct flash" },
    sat: 0.86, mix: PAN, exposure: 1.16, contrast: 0.5,
    shadow: [0.07, 0.07, 0.1], highlight: [0.97, 1, 1], fade: 0.3, glow: 0.42, vignette: 0.12, grain: 0.05
  },
  amber: {
    id: "amber", name: { ko: "앰버 필름", en: "Amber film" },
    sat: 0.88, mix: PAN, exposure: 1.1, contrast: 0.6,
    shadow: [0.13, 0.06, 0.04], highlight: [1, 0.95, 0.87], fade: 0.35, glow: 0.24, vignette: 0.28, grain: 0.06
  },
  cream: {
    id: "cream", name: { ko: "크림", en: "Cream" },
    sat: 0.74, mix: PAN, exposure: 1.06, contrast: 0.26,
    shadow: [0.12, 0.1, 0.07], highlight: [1, 0.975, 0.91], fade: 0.55, glow: 0.18, vignette: 0.1, grain: 0.035
  },
  milk: {
    id: "milk", name: { ko: "밀키 블루", en: "Milky blue" },
    sat: 0.66, mix: PAN, exposure: 1.16, contrast: 0.3,
    shadow: [0.13, 0.13, 0.18], highlight: [0.97, 0.985, 1], fade: 0.6, glow: 0.34, vignette: 0, grain: 0.03
  },
  original: {
    id: "original", name: { ko: "원본", en: "Original" },
    sat: 1, mix: PAN, exposure: 1, contrast: 0,
    shadow: [0, 0, 0], highlight: [1, 1, 1], fade: 0, glow: 0, vignette: 0, grain: 0
  }
} satisfies Record<string, Look>;

export type LookId = keyof typeof LOOKS;
export const LOOK_LIST: Look[] = Object.values(LOOKS) as Look[];
export function getLook(id: string): Look {
  return (LOOKS as Record<string, Look>)[id] ?? LOOKS.silver;
}
