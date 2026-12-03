import { z } from "zod";
import { config, serverClient, type Client } from "./supabase";

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export async function withUser(request: Request, run: (db: Client, user: string) => Promise<Response>) {
  try {
    if (!config()) throw new ApiError(503, "Supabase configuration is missing.");
    if (request.method !== "GET") {
      const origin = request.headers.get("origin");
      const host = request.headers.get("host") ?? new URL(request.url).host;
      if (!origin || URL.parse(origin)?.host !== host) throw new ApiError(403, "Unexpected request origin.");
    }
    const db = await serverClient();
    const { data, error } = await db.auth.getClaims();
    if (error || !data?.claims.sub) throw new ApiError(401, "Sign in to continue.");
    return await run(db, data.claims.sub);
  } catch (error) {
    if (error instanceof ApiError) return Response.json({ error: error.message }, { status: error.status });
    if (error instanceof z.ZodError) {
      const issue = error.issues[0];
      const field = issue?.path.join(" ").replaceAll("_", " ");
      return Response.json({ error: field ? `${field}: ${issue.message}` : issue?.message }, { status: 400 });
    }
    console.error("Journal request failed", error instanceof Error ? error.name : "Database error");
    return Response.json({ error: "The request failed. Try again." }, { status: 500 });
  }
}

export async function readBytes(request: Request, limit: number) {
  const reader = request.body?.getReader();
  if (!reader) throw new ApiError(400, "A request body is required.");
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) return Buffer.concat(chunks, size);
      size += chunk.value.byteLength;
      if (size > limit) {
        await reader.cancel();
        throw new ApiError(413, `Upload exceeds ${Math.round(limit / 1024)} KB.`);
      }
      chunks.push(chunk.value);
    }
  } finally { reader.releaseLock(); }
}

export async function readJson(request: Request): Promise<unknown> {
  const body = await readBytes(request, 24 * 1024);
  try { return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(body)); }
  catch { throw new ApiError(400, "Invalid JSON."); }
}
