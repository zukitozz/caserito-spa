"use client";

import { useRouter } from "next/navigation";

export function BotonSalir() {
  const router = useRouter();
  return (
    <button
      className="text-sm text-neutral-600 underline"
      onClick={async () => {
        await fetch("/api/auth/logout", { method: "POST" });
        router.replace("/login");
        router.refresh();
      }}
    >
      Salir
    </button>
  );
}
