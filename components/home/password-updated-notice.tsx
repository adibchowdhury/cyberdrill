"use client";

import { useSearchParams } from "next/navigation";

export function PasswordUpdatedNotice() {
  const params = useSearchParams();
  if (params.get("notice") !== "password-updated") return null;

  return (
    <p className="mb-6 rounded-lg border border-success/30 bg-success/10 px-4 py-3 text-sm leading-6 text-success-text" role="status">
      Password updated
    </p>
  );
}
