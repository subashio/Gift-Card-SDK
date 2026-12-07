// XYZ Fintech: Next.js App Router. The wrapper ships with "use client" and is SSR-safe,
// so it can be imported straight into a server component.
import { PixllerStore } from "@pixller/web-sdk/react";
import { createSession } from "./session";

export default async function Page() {
  const token = await createSession(); // server-only: calls POST /v1/sessions with your secret key
  return (
    <PixllerStore
      config={{ tenantId: "xyz-fintech", environment: "production", apiBaseUrl: process.env.NEXT_PUBLIC_PIXLLER_API! }}
      sessionToken={token}
      theme={{ brand: { name: "XYZ Gifts" }, colors: { primary: "#7c3aed" } }}
    />
  );
}
