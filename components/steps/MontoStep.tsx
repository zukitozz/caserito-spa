"use client";

import { useState } from "react";

export function MontoStep({
  valorInicial,
  onContinuar,
  onAtras,
}: {
  valorInicial: number;
  onContinuar: (monto: number) => void;
  onAtras?: () => void;
}) {
  const [texto, setTexto] = useState(valorInicial ? String(valorInicial) : "");
  const monto = Math.round(parseFloat(texto.replace(",", ".")) * 100) / 100;
  const valido = Number.isFinite(monto) && monto > 0;

  return (
    <section className="mx-auto flex w-full max-w-md flex-col gap-4 p-4">
      <h1 className="text-xl font-semibold">Monto a cobrar</h1>
      <div className="flex items-center gap-2 rounded-2xl border border-neutral-300 bg-white p-4">
        <span className="text-2xl text-neutral-500">S/</span>
        <input
          autoFocus
          inputMode="decimal"
          value={texto}
          onChange={(e) => setTexto(e.target.value.replace(/[^\d.,]/g, ""))}
          placeholder="0.00"
          className="w-full text-4xl font-semibold outline-none"
        />
      </div>
      <button
        onClick={() => onContinuar(monto)}
        disabled={!valido}
        className="rounded-xl bg-accent p-4 text-lg font-semibold text-accent-fg disabled:opacity-40"
      >
        Aceptar
      </button>
      {onAtras && (
        <button onClick={onAtras} className="p-2 text-neutral-500">
          Atrás
        </button>
      )}
    </section>
  );
}
