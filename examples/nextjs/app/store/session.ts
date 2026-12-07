import "server-only";

/** Mint a short-lived customer token. The server key NEVER reaches the browser. */
export async function createSession(): Promise<string> {
  const res = await fetch(`${process.env.PIXLLER_API}/v1/sessions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.PIXLLER_SERVER_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ customerRef: "CUSTOMER_ID_FROM_YOUR_AUTH" }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error("Could not create Pixller session");
  return (await res.json()).token as string;
}
