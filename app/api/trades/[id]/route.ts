import { z } from "zod";
import { ApiError, readJson, withUser } from "@/lib/api";
import { tradeSchema } from "@/lib/trade";

type Context = { params: Promise<{ id: string }> };

export function GET(request: Request, context: Context) {
  return withUser(request, async (db, user) => {
    const id = z.uuid().parse((await context.params).id);
    const { data, error } = await db.from("journal_trades").select("*").eq("id", id).eq("user_id", user).maybeSingle();
    if (error) throw error;
    if (!data) throw new ApiError(404, "Trade not found.");
    const { user_id: owner, ...trade } = data;
    void owner;
    return Response.json(trade);
  });
}

export function PATCH(request: Request, context: Context) {
  return withUser(request, async (db, user) => {
    const id = z.uuid().parse((await context.params).id);
    const trade = tradeSchema.parse(await readJson(request));
    const { data, error } = await db.from("trades").update(trade).eq("id", id).eq("user_id", user).select("id").maybeSingle();
    if (error) throw error;
    if (!data) throw new ApiError(404, "Trade not found.");
    return Response.json(data);
  });
}

export function DELETE(request: Request, context: Context) {
  return withUser(request, async (db, user) => {
    const id = z.uuid().parse((await context.params).id);
    const { data, error } = await db.from("trades").delete().eq("id", id).eq("user_id", user).select("id").maybeSingle();
    if (error) throw error;
    if (!data) throw new ApiError(404, "Trade not found.");
    return new Response(null, { status: 204 });
  });
}
