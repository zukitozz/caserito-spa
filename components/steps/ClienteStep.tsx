"use client";

import { useState } from "react";
import { reglaCliente } from "@/lib/perfiles/motor";
import type { TipoDocumento } from "@/lib/perfiles/schema";
import type { Receptor } from "@/lib/venta/types";

export function ClienteStep({
  documento,
  onContinuar,
  onAtras,
}: {
  documento: TipoDocumento | null;
  onContinuar: (r: Receptor | null) => void;
  onAtras?: () => void;
}) {
  const obligatorio = reglaCliente(documento) === "obligatorio";
  const [numero, setNumero] = useState("");
  const [nombre, setNombre] = useState("");
  const [cargando, setCargando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [manual, setManual] = useState(false);

  const valido = /^(\d{8}|\d{11})$/.test(numero) && (documento !== "factura" || numero.length === 11);

  async function buscar() {
    setCargando(true);
    setAviso(null);
    try {
      const res = await fetch(`/api/consulta-doc?numero=${numero}`);
      const data = await res.json();
      if (res.ok) {
        setNombre(data.razonSocial);
      } else {
        setAviso(data.error ?? "No se pudo consultar");
        if (data.manual) setManual(true);
      }
    } catch {
      setAviso("Sin conexión: ingresa el nombre manualmente");
      setManual(true);
    } finally {
      setCargando(false);
    }
  }

  function continuar() {
    onContinuar({
      tipoDocumento: numero.length === 11 ? "6" : "1",
      numeroDocumento: numero,
      razonSocial: nombre.trim(),
    });
  }

  return (
    <section className="mx-auto flex w-full max-w-md flex-col gap-4 p-4">
      <h1 className="text-xl font-semibold">Cliente {obligatorio ? "" : "(opcional)"}</h1>
      <label className="flex flex-col gap-1 text-sm">
        {documento === "factura" ? "RUC" : "DNI o RUC"}
        <div className="flex gap-2">
          <input
            inputMode="numeric"
            maxLength={11}
            value={numero}
            onChange={(e) => {
              setNumero(e.target.value.replace(/\D/g, ""));
              setNombre("");
            }}
            className="min-w-0 flex-1 rounded-xl border border-neutral-300 p-3 text-lg"
          />
          <button
            onClick={buscar}
            disabled={!valido || cargando}
            className="rounded-xl bg-accent px-4 font-medium text-accent-fg disabled:opacity-40"
          >
            {cargando ? "…" : "Buscar"}
          </button>
        </div>
      </label>

      {(nombre || manual) && (
        <label className="flex flex-col gap-1 text-sm">
          Nombre / Razón social
          <input
            value={nombre}
            readOnly={!manual}
            onChange={(e) => setNombre(e.target.value)}
            className="rounded-xl border border-neutral-300 p-3 text-lg read-only:bg-neutral-100"
          />
        </label>
      )}
      {aviso && <p className="text-sm text-amber-700">{aviso}</p>}

      <button
        onClick={continuar}
        disabled={!valido || !nombre.trim()}
        className="rounded-xl bg-accent p-4 text-lg font-semibold text-accent-fg disabled:opacity-40"
      >
        Continuar
      </button>
      {!obligatorio && (
        <button onClick={() => onContinuar(null)} className="p-2 text-neutral-600 underline">
          Continuar sin cliente
        </button>
      )}
      {onAtras && (
        <button onClick={onAtras} className="p-2 text-neutral-500">
          Atrás
        </button>
      )}
    </section>
  );
}
