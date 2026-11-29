"use client";

import { useEffect, useState } from "react";
import "swagger-ui-dist/swagger-ui.css";

/**
 * Interactive OpenAPI explorer using the prebuilt Swagger UI bundle.
 * Sign in first: the explorer sends your session cookie, so "Try it out" acts as your account.
 */
export function ApiDocs() {
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    import("swagger-ui-dist/swagger-ui-bundle")
      .then(({ default: SwaggerUIBundle }) => {
        if (cancelled) return;
        SwaggerUIBundle({
          url: "/api/openapi.json",
          dom_id: "#swagger-ui",
          docExpansion: "list",
          defaultModelsExpandDepth: 0,
          tryItOutEnabled: true,
        });
      })
      .catch(() => {
        if (!cancelled) setError("The interactive explorer could not load. The raw spec is still available at /api/openapi.json.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="paper rounded-xl border border-line p-2">
      {error ? <p role="alert" className="p-4 text-sm font-medium text-danger-ink">{error}</p> : null}
      <div id="swagger-ui" />
    </div>
  );
}
