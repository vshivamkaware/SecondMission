import { getAccount, setVerification } from "@/lib/auth";
import { authorize, fail, ok, readJson } from "@/lib/http";
import { listAccountsForReview } from "@/lib/trust";
import { asObject } from "@/lib/validate";

export const dynamic = "force-dynamic";

/** Admin only: organisation accounts waiting for approval, and accounts veterans have reported. */
export async function GET(request: Request): Promise<Response> {
  const actor = authorize(request, ["admin"], "Only admins review accounts.");
  if (actor instanceof Response) return actor;
  return ok(listAccountsForReview());
}

/** Admin only: verify or reject an employer, provider or organisation account. */
export async function PATCH(request: Request): Promise<Response> {
  const actor = authorize(request, ["admin"], "Only admins review accounts.");
  if (actor instanceof Response) return actor;
  const body = asObject(await readJson(request));
  const raw = typeof body?.userId === "string" ? body.userId : "";
  const verification = body?.verification;
  if (!/^user-[0-9a-f-]{36}$|^user-[a-z]+$/.test(raw) || (verification !== "VERIFIED" && verification !== "REJECTED")) {
    return fail(400, "Provide a userId and verification VERIFIED or REJECTED.");
  }
  const target = getAccount(raw);
  if (!target || !["employer", "provider", "organization"].includes(target.role)) return fail(404, "No organisation account with that id.");
  setVerification(target.id, verification);
  return ok({ account: getAccount(target.id) });
}
