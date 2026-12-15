"use client";

import { useState } from "react";
import { documentoUnico, pasosEfectivos } from "@/lib/perfiles/motor";
import type { Perfil, TipoDocumento } from "@/lib/perfiles/schema";
import type { Producto } from "@/lib/catalogo/repo";
import type { ItemVenta, Receptor } from "@/lib/venta/types";
import { PAGO_INICIAL, pagosDe, type EstadoPago } from "@/lib/ventas/tipos";
import { TipoDocumentoStep } from "@/components/steps/TipoDocumentoStep";
import { ClienteStep } from "@/components/steps/ClienteStep";
import { MontoStep } from "@/components/steps/MontoStep";
import { ProductosStep, totalCarrito, type LineaCarrito } from "@/components/steps/ProductosStep";
import { EsperaStep } from "@/components/esperas/EsperaStep";
import { VoucherStep } from "@/components/steps/VoucherStep";

export type NegocioInfo = { nombre: string; ruc: string; qrPagoUrl: string | null };

export function FlujoVenta({
  perfil,
  negocio,
  productos,
  yapeVerificado = false,
}: {
  perfil: Perfil;
  negocio: NegocioInfo;
  /** Catálogo del negocio; vacío si el perfil no usa el paso "productos" */
  productos: Producto[];
  /** El Yape se cobra con PayHub: la venta queda en espera hasta que se confirme el pago */
  yapeVerificado?: boolean;
}) {
  const pasos = pasosEfectivos(perfil);
  const [idx, setIdx] = useState(0);
  const [documento, setDocumento] = useState<TipoDocumento | null>(documentoUnico(perfil));
  const [receptor, setReceptor] = useState<Receptor | null>(null);
  const [monto, setMonto] = useState(0);
  const [carrito, setCarrito] = useState<LineaCarrito[]>([]);
  const [pago, setPago] = useState<EstadoPago>(PAGO_INICIAL);

  const paso = pasos[idx];
  const siguiente = () => setIdx((i) => Math.min(i + 1, pasos.length - 1));
  const atras = () => setIdx((i) => Math.max(i - 1, 0));
  const reiniciar = () => {
    setIdx(0);
    setDocumento(documentoUnico(perfil));
    setReceptor(null);
    setMonto(0);
    setCarrito([]);
    setPago(PAGO_INICIAL);
  };

  // Líneas a emitir: el carrito (catálogo) o un único concepto por el monto libre.
  const items: ItemVenta[] = pasos.some((p) => p.tipo === "productos")
    ? carrito.map((l) => ({ descripcion: l.nombre, cantidad: l.cantidad, precioUnitario: l.precioUnitario, productoId: l.productoId }))
    : [{ descripcion: perfil.descripcionComprobante, cantidad: 1, precioUnitario: monto }];

  switch (paso.tipo) {
    case "tipo_documento":
      return (
        <TipoDocumentoStep
          permitidos={perfil.documentos}
          onElegir={(d) => {
            setDocumento(d);
            siguiente();
          }}
          onAtras={idx > 0 ? atras : undefined}
        />
      );
    case "cliente":
      return (
        <ClienteStep
          documento={documento}
          onContinuar={(r) => {
            setReceptor(r);
            siguiente();
          }}
          onAtras={idx > 0 ? atras : undefined}
        />
      );
    case "monto":
      return (
        <MontoStep
          valorInicial={monto}
          onContinuar={(m) => {
            setMonto(m);
            siguiente();
          }}
          onAtras={idx > 0 ? atras : undefined}
        />
      );
    case "productos":
      return (
        <ProductosStep
          productos={productos}
          carrito={carrito}
          onCarrito={setCarrito}
          pago={pago}
          onPago={setPago}
          yapeVerificado={yapeVerificado}
          onContinuar={siguiente}
          onAtras={idx > 0 ? atras : undefined}
        />
      );
    case "voucher": {
      const pagosVenta = pasos.some((p) => p.tipo === "productos") ? pagosDe(pago, totalCarrito(carrito)) : undefined;
      // Con Yape verificado, la venta queda en espera hasta que PayHub confirme el pago
      if (yapeVerificado && pagosVenta?.some((p) => p.metodo === "yape")) {
        return (
          <EsperaStep documento={documento!} receptor={receptor} items={items} pagos={pagosVenta} onNuevaVenta={reiniciar} onAtras={atras} />
        );
      }
      return (
        <VoucherStep
          documento={documento!}
          receptor={receptor}
          items={items}
          pagos={pagosVenta}
          negocio={negocio}
          onNuevaVenta={reiniciar}
          onAtras={atras}
        />
      );
    }
  }
}
