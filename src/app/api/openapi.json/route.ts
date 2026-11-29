import { ok } from "@/lib/http";
import { openApiSpec } from "@/lib/openapi";

export const dynamic = "force-dynamic";

/** Machine-readable OpenAPI 3.1 description of this API. */
export async function GET(): Promise<Response> {
  return ok(openApiSpec);
}
