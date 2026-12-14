import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

/** Public account-deletion page (Google Play web-link requirement).
 *  Anyone can request deletion of their Ceyo account here without the app:
 *  signed-in users delete instantly in Settings; everyone else sends a
 *  request from their account email and we delete after verifying ownership. */
export const Route = createFileRoute("/delete-account")({
  head: () => ({
    meta: [
      { title: "Delete your Ceyo account — Ceyo" },
      { name: "description", content: "Request permanent deletion of your Ceyo account and associated data, in the app or from the web." },
      { property: "og:title", content: "Delete your Ceyo account — Ceyo" },
      { property: "og:description", content: "Request permanent deletion of your Ceyo account and associated data." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DeleteAccount,
});

function DeleteAccount() {
  const [email, setEmail] = useState("");
  const mailto = `mailto:hello@ceyo.si?subject=${encodeURIComponent("Delete my Ceyo account")}&body=${encodeURIComponent(
    `Please permanently delete my Ceyo account${email ? ` (${email})` : ""} and all associated data. I understand this cannot be undone.`,
  )}`;
  return (
    <main className="mx-auto min-h-dvh max-w-2xl bg-background px-6 py-16 text-foreground">
      <h1 className="text-3xl font-semibold">Delete your Ceyo account</h1>
      <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
        This page is for the <strong>Ceyo</strong> app by Megsy LLC. Deleting your account permanently
        removes your profile, conversations, generated images and videos, files, and subscription
        credits from our servers. This cannot be undone. Records we must keep by law (such as payment
        receipts) are retained only as required and are not used for anything else.
      </p>
      <h2 className="mt-10 text-lg font-semibold">Delete instantly in the app</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        Open Ceyo → Settings → Delete Account, type DELETE, and confirm. Accounts created with Google,
        GitHub, or Telegram do not need a password.
      </p>
      <a href="/settings/delete-account" className="mt-4 inline-block rounded-lg bg-rose-500 px-4 py-2 text-sm font-medium text-white">
        Open account deletion
      </a>
      <h2 className="mt-10 text-lg font-semibold">Request deletion from the web</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
        No longer have the app? Enter the email on your Ceyo account and send the request. We verify
        ownership from that email address and complete deletion within 30 days, then confirm by email.
      </p>
      <label className="mt-4 block text-xs font-medium uppercase tracking-wider text-muted-foreground" htmlFor="delete-email">
        Account email
      </label>
      <input
        id="delete-email"
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="you@example.com"
        className="mt-2 w-full rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm outline-none"
      />
      <a href={mailto} className="mt-4 inline-block rounded-lg border border-border px-4 py-2 text-sm font-medium">
        Send deletion request
      </a>
      <p className="mt-8 text-xs text-muted-foreground">
        Questions: <a className="underline" href="mailto:hello@ceyo.si">hello@ceyo.si</a> ·{" "}
        <a className="underline" href="/privacy">Privacy Policy</a>
      </p>
    </main>
  );
}
