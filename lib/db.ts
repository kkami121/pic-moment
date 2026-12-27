/** 혼자 찍은 사진은 서버로 보내지 않고 이 기기의 IndexedDB에만 보관합니다. */
export type Shot = { id: string; blob: Blob; frames: Blob[] };
export type Draft = { key: "solo"; themeId: string; shots: Shot[]; savedAt: number };
export type AlbumItem = { id: string; themeId: string; createdAt: number; image: Blob };

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("pic-moment", 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore("draft", { keyPath: "key" });
      req.result.createObjectStore("album", { keyPath: "id" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(store, mode);
      const req = fn(tx.objectStore(store));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export const saveDraft = (draft: Draft) => run("draft", "readwrite", (s) => s.put(draft));
export const loadDraft = () => run<Draft | undefined>("draft", "readonly", (s) => s.get("solo"));
export const clearDraft = () => run("draft", "readwrite", (s) => s.delete("solo"));
export const saveAlbum = (item: AlbumItem) => run("album", "readwrite", (s) => s.put(item));
export const deleteAlbum = (id: string) => run("album", "readwrite", (s) => s.delete(id));
export const listAlbum = async () =>
  (await run<AlbumItem[]>("album", "readonly", (s) => s.getAll())).sort((a, b) => b.createdAt - a.createdAt);

/** 내가 만든 반쪽 네컷. 삭제 권한 키는 만든 기기에만 남습니다. */
export type MyHalf = { id: string; ownerKey: string; createdAt: number };
const HALVES = "pic-moment-halves";
export function listMyHalves(): MyHalf[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(HALVES) ?? "[]");
    return Array.isArray(v) ? (v as MyHalf[]) : [];
  } catch {
    return [];
  }
}
export function addMyHalf(h: MyHalf) {
  localStorage.setItem(HALVES, JSON.stringify([h, ...listMyHalves()]));
}
export function removeMyHalf(id: string) {
  localStorage.setItem(HALVES, JSON.stringify(listMyHalves().filter((h) => h.id !== id)));
}
