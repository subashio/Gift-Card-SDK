// ABC Bank: a React (Vite/CRA) app.
import { PixllerStore } from "@pixller/web-sdk/react";

export default function GiftCardsPage({ sessionToken }: { sessionToken?: string }) {
  return (
    <PixllerStore
      config={{
        tenantId: "abc-bank",
        environment: "sandbox",
        theme: { brand: { name: "ABC Bank Rewards" }, colors: { primary: "#0f766e", accent: "#ccfbf1" }, mode: "auto" },
        onCardIssued: (v) => console.log("issued", v),
      }}
      sessionToken={sessionToken}                       // from your backend: POST /v1/sessions
      onSessionExpired={() => fetch("/api/pixller-session").then((r) => r.text())}
      // rewardsProvider={{ getBalance, hold, confirm, release }}   // pattern B: points via the app's own session
    />
  );
}
