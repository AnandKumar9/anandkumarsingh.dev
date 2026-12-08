"use client";

import { useState } from "react";

export default function CopyEmail({ email }: { email: string }) {
  const [status, setStatus] = useState("");

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(email);
      setStatus("");
    } catch {
      setStatus("Copy failed. Select the address to copy it.");
    }
  }

  return (
    <>
      <button type="button" onClick={copyEmail} aria-label="Copy email address" title="Copy email address">
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <rect x="8" y="8" width="12" height="12" rx="2" />
          <path d="M16 5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2" />
        </svg>
      </button>
      <span role="status">{status}</span>
    </>
  );
}
