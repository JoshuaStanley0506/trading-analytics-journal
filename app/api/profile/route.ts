import { readJson, withUser } from "@/lib/api";
import { profileSchema } from "@/lib/trade";

export function PATCH(request: Request) {
  return withUser(request, async (db, user) => {
    const profile = profileSchema.parse(await readJson(request));
    const { error } = await db.from("profiles").update(profile).eq("id", user).select("id").single();
    if (error) throw error;
    return Response.json(profile);
  });
}
