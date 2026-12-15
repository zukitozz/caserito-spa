"use client";

import { useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import type { TipoDocumento } from "@/lib/perfiles/schema";
import type { ItemVenta, Receptor, ResultadoEmision } from "@/lib/venta/types";
import { describirPagos, type PagoVenta } from "@/lib/ventas/tipos";
import { cantidad as fmtCantidad, r2, soles } from "@/lib/format";
import type { NegocioInfo } from "@/components/venta/FlujoVenta";

const TITULO: Record<TipoDocumento, string> = {
  nota_despacho: "NOTA DE DESPACHO",
  boleta: "BOLETA DE VENTA ELECTRÓNICA",
  factura: "FACTURA ELECTRÓNICA",
};

export function VoucherStep({
  documento,
  receptor,
  items,
  pagos,
  esperaId,
  negocio,
  onNuevaVenta,
  onAtras,
}: {
  documento: TipoDocumento;
  receptor: Receptor | null;
  items: ItemVenta[];
  pagos?: PagoVenta[];
  /** Venta con cobro Yape ya confirmado: el servidor emite lo que guardó en esa espera */
  esperaId?: string;
  negocio: NegocioInfo;
  onNuevaVenta: () => void;
  onAtras: () => void;
}) {
  const [resultado, setResultado] = useState<ResultadoEmision | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  const [definitivo, setDefinitivo] = useState(false);
  const emitiendo = useRef(false);
  // Número y fecha del primer intento: un reintento reenvía el MISMO número (nunca uno nuevo).
  const intento = useRef<{ numeracion?: string; fechaEmision?: string }>({});

  async function solicitar(): Promise<ResultadoEmision> {
    const res = await fetch("/api/comprobantes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        documento,
        receptor,
        items,
        pagos,
        esperaId,
        ...intento.current,
      }),
      signal: AbortSignal.timeout(90_000),
    });
    const data = await res.json();
    if (!res.ok) {
      if (data.numeracion) intento.current = { numeracion: data.numeracion, fechaEmision: data.fecha };
      throw Object.assign(new Error(data.error ?? "No se pudo emitir"), { definitivo: !!data.definitivo });
    }
    return data;
  }

  function emitir() {
    // El guard evita doble emisión (doble efecto de StrictMode o doble toque).
    if (emitiendo.current) return;
    emitiendo.current = true;
    solicitar()
      .then((r) => {
        setResultado(r);
        // La bandeja de cobros en espera se actualiza sola
        if (esperaId) window.dispatchEvent(new Event("caserito-esperas"));
      })
      .catch((e: Error & { definitivo?: boolean }) => {
        setDefinitivo(!!e.definitivo);
        setError(
          e instanceof TypeError || e.name === "TimeoutError"
            ? "Sin conexión con el servidor. Reintenta: se usará el mismo número."
            : e.message,
        );
      })
      .finally(() => {
        setCargando(false);
        emitiendo.current = false;
      });
  }

  function reintentar() {
    setCargando(true);
    setError(null);
    emitir();
  }

  useEffect(() => {
    emitir();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (cargando) return <p className="p-8 text-center text-neutral-600">Emitiendo…</p>;

  if (error || !resultado) {
    return (
      <section className="mx-auto flex max-w-md flex-col gap-3 p-4">
        <p className="rounded-xl bg-red-50 p-4 text-red-800">{error}</p>
        {!definitivo && (
          <button onClick={reintentar} className="rounded-xl bg-accent p-4 font-semibold text-accent-fg">
            Reintentar
          </button>
        )}
        <button onClick={onAtras} className="p-2 text-neutral-500">
          Atrás
        </button>
      </section>
    );
  }

  return (
    <section className="mx-auto flex w-full max-w-md flex-col items-center gap-4 p-4">
      <article className="ticket w-full max-w-[80mm] bg-white p-3 text-[13px] leading-snug text-black shadow">
        <p className="text-center font-bold">{negocio.nombre}</p>
        <p className="text-center">RUC {negocio.ruc}</p>
        <p className="mt-2 text-center font-bold">{TITULO[resultado.documento]}</p>
        <p className="text-center font-bold">{resultado.numeracion}</p>
        <hr className="my-2 border-dashed border-black" />
        <p>Fecha: {resultado.fecha.replace("T", " ")}</p>
        {resultado.receptor.tipoDocumento !== "0" && (
          <>
            <p>
              {resultado.receptor.tipoDocumento === "6" ? "RUC" : "DNI"}: {resultado.receptor.numeroDocumento}
            </p>
            <p>Cliente: {resultado.receptor.razonSocial}</p>
          </>
        )}
        <hr className="my-2 border-dashed border-black" />
        {resultado.items.map((it, i) => (
          <div key={i} className="flex justify-between gap-2">
            <span>
              {it.cantidad !== 1 ? `${fmtCantidad(it.cantidad)} x ` : ""}
              {it.descripcion}
            </span>
            <span className="shrink-0">{soles(r2(it.cantidad * it.precioUnitario))}</span>
          </div>
        ))}
        <div className="mt-1 flex justify-between text-base font-bold">
          <span>TOTAL</span>
          <span>S/ {resultado.total.toFixed(2)}</span>
        </div>
        {pagos && pagos.length > 0 && <p className="text-xs">Pago: {describirPagos(pagos)}</p>}
        {resultado.qr ? (
          <div className="mt-3 flex justify-center">
            <QRCodeSVG value={resultado.qr} size={110} />
          </div>
        ) : resultado.documento === "nota_despacho" ? (
          <p className="mt-3 text-center text-xs font-bold">DOCUMENTO INTERNO SIN VALOR TRIBUTARIO</p>
        ) : null}
      </article>

      {resultado.aviso && (
        <p className="no-print w-full rounded-xl bg-amber-50 p-3 text-sm text-amber-800">{resultado.aviso}</p>
      )}

      {negocio.qrPagoUrl && (
        <div className="no-print flex flex-col items-center gap-1">
          <p className="text-sm text-neutral-600">Escanea para pagar</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={negocio.qrPagoUrl} alt="QR de pago" className="h-56 w-56 object-contain" />
        </div>
      )}

      <div className="no-print flex w-full flex-col gap-2">
        <button onClick={() => window.print()} className="rounded-xl bg-accent p-4 text-lg font-semibold text-accent-fg">
          Imprimir voucher
        </button>
        <button onClick={onNuevaVenta} className="rounded-xl border border-neutral-300 p-4 font-medium">
          Nueva venta
        </button>
      </div>
    </section>
  );
}
