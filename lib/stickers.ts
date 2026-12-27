export const STICKERS = ["bunny", "bear", "heart", "star", "moon", "diamond"] as const;
export type StickerKind = (typeof STICKERS)[number];
/** x, y는 사진 안에서의 중심 위치(0~1), size는 짧은 변에 대한 비율 */
export type Sticker = { id: string; kind: StickerKind; x: number; y: number; size: number; rot: number };
export const stickerUrl = (kind: StickerKind) => `/samples/sticker-${kind}.webp`;
