import { joinHalf, rateLimit, readPhotos, toResponse } from "@/lib/server/halves";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    rateLimit(req);
    const { photos } = await readPhotos(req);
    return Response.json(await joinHalf((await params).id, photos));
  } catch (error) {
    return toResponse(error);
  }
}
