"use client";

import { useEffect, useRef, useState } from "react";
import type { TipoDocumento } from "@/lib/perfiles/schema";
import type { ItemVenta, Receptor } from "@/lib/venta/types";
import { soles } from "@/lib/format";
import type { PagoVenta } from "@/lib/ventas/tipos";

type Creada = { id: string; montoACobrar: number; monto: number; segundos: number };

/** Paso final cuando la venta incluye Yape verificado: crea el cobro y deja la venta en la bandeja de espera. */
export function EsperaStep({
  documento,
  receptor,
  items,
  pagos,
  onNuevaVenta,
  onAtras,
}: {
  documento: TipoDocumento;
  receptor: Receptor | null;
  items: ItemVenta[];
  pagos: PagoVenta[];
  onNuevaVenta: () => void;
  onAtras: () => void;
}) {
  const [creada, setCreada] = useState<Creada | null>(null);
  const [error, setError] = useState<string | null>(null);
  const enCurso = useRef(false);

  function crear() {
    // Evita crear dos cobros (StrictMode o doble toque)
    if (enCurso.current) return;
    enCurso.current = true;
    fetch("/api/esperas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ documento, receptor, items, pagos }),
      signal: AbortSignal.timeout(20_000),
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error ?? "No se pudo crear el cobro");
        setCreada(data);
        window.dispatchEvent(new Event("caserito-esperas"));
      })
      .catch((e: Error) => {
        setError(e instanceof TypeError || e.name === "TimeoutError" ? "Sin conexión con el servidor. Inténtalo de nuevo." : e.message);
      })
      .finally(() => {
        enCurso.current = false;
      });
  }

  useEffect(() => {
    crear();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (error) {
    return (
      <section className="mx-auto flex max-w-md flex-col gap-3 p-4">
        <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-800">{error}</p>
        <button type="button" onClick={() => { setError(null); crear(); }} className="rounded-xl bg-accent p-4 text-lg font-semibold text-accent-fg">
          Reintentar
        </button>
        <button type="button" onClick={onAtras} className="p-2 text-neutral-500">Atrás</button>
      </section>
    );
  }
  if (!creada) return <p className="p-8 text-center text-neutral-600">Creando cobro Yape…</p>;

  const ajuste = Math.round((creada.montoACobrar - creada.monto) * 100) / 100;
  return (
    <section className="mx-auto flex max-w-md flex-col items-center gap-4 p-6 text-center">
      <p className="text-sm font-medium text-neutral-600">Cobro Yape en espera</p>
      <p className="text-5xl font-bold tabular-nums">{soles(creada.montoACobrar)}</p>
      <p className="text-neutral-700">El cliente debe yapear <strong>exactamente</strong> este monto al Yape de la caja.</p>
      {ajuste > 0 && (
        <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          Incluye {soles(ajuste)} de ajuste para distinguirlo de otros cobros iguales. La venta se registra por {soles(creada.monto)}.
        </p>
      )}
      <p className="text-sm text-neutral-500">
        Puedes atender otra venta: el pago aparecerá en la bandeja <strong>Cobros en espera</strong> y ahí lo confirmas para emitir el comprobante.
      </p>
      <button type="button" onClick={onNuevaVenta} className="w-full rounded-xl bg-accent p-4 text-lg font-semibold text-accent-fg">
        Nueva venta
      </button>
    </section>
  );
}
