"use client";

import { useMemo, useState } from "react";
import { esPreparado, type Producto } from "@/lib/catalogo/repo";
import { cantidad as fmtCantidad, r2, soles } from "@/lib/format";
import { ETIQUETA_METODO, METODOS_PAGO, pagosDe, restantePago, type EstadoPago, type MetodoPago } from "@/lib/ventas/tipos";
import { Inicial } from "@/components/inventario/comunes";
import { IconoBuscar, IconoCerrar, IconoRestar, IconoSumar } from "@/components/ui/Iconos";

export type LineaCarrito = {
  productoId: string;
  nombre: string;
  unidad: "unid" | "kg";
  precioUnitario: number;
  stock: number;
  cantidad: number;
};

export const totalCarrito = (c: LineaCarrito[]) => r2(c.reduce((a, l) => a + l.cantidad * l.precioUnitario, 0));

/** Cantidad editable: acepta decimales (kg) y solo avisa hacia arriba cuando el valor es válido. */
function CampoCantidad({ linea, onCambio }: { linea: LineaCarrito; onCambio: (n: number) => void }) {
  const [texto, setTexto] = useState(String(linea.cantidad));
  const paso = linea.unidad === "kg" ? 0.5 : 1;
  const aplicar = (n: number) => {
    const v = Math.max(0, Math.round(n * 1000) / 1000);
    setTexto(String(v));
    onCambio(v);
  };

  return (
    <div className="flex items-center gap-1">
      <button type="button" aria-label="Quitar uno" onClick={() => aplicar(linea.cantidad - paso)} className="grid h-9 w-9 place-items-center rounded-lg border border-neutral-300 bg-white">
        <IconoRestar width={16} height={16} />
      </button>
      <input
        inputMode="decimal"
        aria-label={`Cantidad de ${linea.nombre}`}
        value={texto}
        onChange={(e) => {
          const t = e.target.value.replace(/[^\d.,]/g, "");
          setTexto(t);
          const n = Number.parseFloat(t.replace(",", "."));
          onCambio(Number.isFinite(n) && n > 0 ? n : 0);
        }}
        className="h-9 w-16 rounded-lg border border-neutral-300 bg-white text-center tabular-nums outline-none focus:border-brand"
      />
      <button type="button" aria-label="Agregar uno" onClick={() => aplicar(linea.cantidad + paso)} className="grid h-9 w-9 place-items-center rounded-lg border border-neutral-300 bg-white">
        <IconoSumar width={16} height={16} />
      </button>
    </div>
  );
}

export function ProductosStep({
  productos,
  carrito,
  onCarrito,
  pago,
  onPago,
  yapeVerificado,
  onContinuar,
  onAtras,
}: {
  productos: Producto[];
  carrito: LineaCarrito[];
  onCarrito: (c: LineaCarrito[]) => void;
  pago: EstadoPago;
  onPago: (p: EstadoPago) => void;
  yapeVerificado: boolean;
  onContinuar: () => void;
  onAtras?: () => void;
}) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<string | null>(null);
  // En móvil el selector se abre con "+ Agregar productos"; en escritorio siempre está al lado.
  const [seleccionando, setSeleccionando] = useState(carrito.length === 0);

  const categorias = useMemo(
    () => [...new Set(productos.filter((p) => p.activo && p.tipo !== "insumo" && p.categoria).map((p) => p.categoria))].sort((a, b) => a.localeCompare(b)),
    [productos],
  );
  const disponibles = useMemo(() => {
    const t = q.trim().toLowerCase();
    return productos.filter(
      (p) => p.activo && p.tipo !== "insumo" && (!cat || p.categoria === cat) && (!t || p.nombre.toLowerCase().includes(t) || p.codigo.toLowerCase().includes(t)),
    );
  }, [productos, q, cat]);

  const total = totalCarrito(carrito);
  const restante = restantePago(pago, total);
  const pagoValido = !pago.combinado || (pagosDe(pago, total).length > 0 && restante === 0);
  const valido = carrito.length > 0 && carrito.every((l) => l.cantidad > 0) && pagoValido;

  /** Pasa a pago combinado con dos partes: el método actual con el total y uno nuevo vacío */
  function combinar() {
    const otro = METODOS_PAGO.find((m) => m !== pago.metodo) ?? "yape";
    onPago({ ...pago, combinado: true, partes: [{ metodo: pago.metodo, monto: total ? String(total) : "" }, { metodo: otro, monto: "" }] });
  }
  const cambiarParte = (i: number, c: Partial<EstadoPago["partes"][number]>) =>
    onPago({ ...pago, partes: pago.partes.map((x, k) => (k === i ? { ...x, ...c } : x)) });

  function agregar(p: Producto) {
    const i = carrito.findIndex((l) => l.productoId === p.id);
    if (i >= 0) {
      const paso = p.unidad === "kg" ? 0.5 : 1;
      onCarrito(carrito.map((l, k) => (k === i ? { ...l, cantidad: Math.round((l.cantidad + paso) * 1000) / 1000 } : l)));
    } else {
      onCarrito([
        ...carrito,
        { productoId: p.id, nombre: p.nombre, unidad: p.unidad, precioUnitario: p.precioVenta, stock: esPreparado(p) ? Number.POSITIVE_INFINITY : p.stock, cantidad: p.unidad === "kg" ? 0.5 : 1 },
      ]);
    }
    setSeleccionando(false);
  }

  return (
    <section className="mx-auto grid w-full max-w-5xl gap-5 p-4 md:p-8 lg:max-w-[1500px] lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start lg:gap-8 xl:grid-cols-[minmax(0,1fr)_440px]">
      {/* Selector de productos */}
      <div className={`${seleccionando ? "flex" : "hidden"} flex-col gap-3 lg:flex`}>
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Productos</h2>
          {carrito.length > 0 && (
            <button type="button" onClick={() => setSeleccionando(false)} className="text-sm text-neutral-600 underline lg:hidden">
              Volver al carrito
            </button>
          )}
        </div>
        <label className="flex items-center gap-2 rounded-full border border-neutral-200 bg-white px-4 py-2.5 text-neutral-500">
          <IconoBuscar width={18} height={18} />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar por nombre o código…"
            aria-label="Buscar productos"
            className="w-full bg-transparent text-neutral-900 outline-none placeholder:text-neutral-400"
          />
        </label>
        {categorias.length > 1 && (
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por categoría">
            {[null, ...categorias].map((c) => (
              <button
                key={c ?? "todas"}
                type="button"
                aria-pressed={cat === c}
                onClick={() => setCat(c)}
                className={`rounded-full px-3.5 py-1.5 text-sm font-medium ${
                  cat === c ? "bg-neutral-900 text-white" : "border border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-50"
                }`}
              >
                {c ?? "Todos"}
              </button>
            ))}
          </div>
        )}
        {disponibles.length === 0 ? (
          <p className="py-8 text-center text-neutral-500">
            {productos.length === 0 ? "No hay productos. Créalos en Inventario." : "No hay productos que coincidan."}
          </p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2 lg:max-h-[calc(100dvh-15rem)] lg:overflow-y-auto lg:pr-1 2xl:grid-cols-3">
            {disponibles.map((p) => {
              const preparado = esPreparado(p);
              const bajo = !preparado && p.stock <= p.stockMinimo;
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => agregar(p)}
                    className="flex w-full items-center gap-3 rounded-2xl border border-neutral-200 bg-white p-3 text-left hover:border-neutral-300 active:bg-brand-soft"
                  >
                    <Inicial nombre={p.nombre} categoria={p.categoria} />
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 font-medium leading-snug">{p.nombre}</span>
                      <span className={`block text-xs ${bajo ? "font-medium text-red-700" : "text-neutral-500"}`}>
                        {preparado ? "Preparado" : `${bajo ? "▲ " : ""}Stock ${fmtCantidad(p.stock)} ${p.unidad === "kg" ? "kg" : "unid."}`}
                      </span>
                    </span>
                    <span className="shrink-0 tabular-nums font-semibold">
                      {soles(p.precioVenta)}
                      {p.unidad === "kg" && <span className="text-xs font-normal text-neutral-500">/kg</span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Carrito */}
      <div
        className={`${seleccionando ? "hidden" : "flex"} flex-col gap-4 lg:sticky lg:top-20 lg:flex lg:rounded-3xl lg:border lg:border-neutral-200 lg:bg-white lg:p-6 lg:shadow-sm`}
      >
        <h2 className="text-lg font-semibold">Venta</h2>

        {carrito.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-neutral-300 p-6 text-center text-neutral-500">
            Agrega productos para empezar.
          </p>
        ) : (
          <ul className="divide-y divide-neutral-100 rounded-2xl border border-neutral-200 bg-white lg:max-h-[40vh] lg:overflow-y-auto lg:border-neutral-100">
            {carrito.map((l, i) => (
              <li key={l.productoId} className="flex flex-col gap-2 p-3">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-medium">{l.nombre}</p>
                  <button
                    type="button"
                    aria-label={`Quitar ${l.nombre}`}
                    onClick={() => onCarrito(carrito.filter((_, k) => k !== i))}
                    className="rounded-lg p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
                  >
                    <IconoCerrar width={18} height={18} />
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <CampoCantidad linea={l} onCambio={(n) => onCarrito(carrito.map((x, k) => (k === i ? { ...x, cantidad: n } : x)))} />
                  <p className="text-right text-sm tabular-nums">
                    <span className="text-neutral-500">
                      {soles(l.precioUnitario)} {l.unidad === "kg" ? "/kg" : "c/u"}
                    </span>
                    <span className="block font-semibold">{soles(r2(l.cantidad * l.precioUnitario))}</span>
                  </p>
                </div>
                {l.cantidad > l.stock && (
                  <p className="text-xs text-amber-800">
                    Solo hay {fmtCantidad(l.stock)} {l.unidad === "kg" ? "kg" : "unid."} en stock; se registrará igual.
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}

        <button
          type="button"
          onClick={() => setSeleccionando(true)}
          className="rounded-xl border border-neutral-300 bg-white p-3 text-sm font-medium text-brand lg:hidden"
        >
          + Agregar productos
        </button>

        <div className="flex items-baseline justify-between border-t border-neutral-200 pt-3">
          <span className="text-lg">Total</span>
          <span className="text-3xl font-semibold tabular-nums">{soles(total)}</span>
        </div>

        <fieldset>
          <legend className="mb-2 flex w-full items-center justify-between text-sm font-medium text-neutral-700">
            <span>Pago</span>
            {carrito.length > 0 &&
              (pago.combinado ? (
                <button type="button" onClick={() => onPago({ ...pago, combinado: false })} className="text-xs font-medium text-brand underline">
                  Un solo método
                </button>
              ) : (
                <button type="button" onClick={combinar} className="text-xs font-medium text-brand underline">
                  Combinar pagos
                </button>
              ))}
          </legend>
          {!pago.combinado ? (
            <div className="grid grid-cols-4 gap-2">
              {METODOS_PAGO.map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={pago.metodo === m}
                  onClick={() => onPago({ ...pago, metodo: m })}
                  className={`rounded-xl border px-1 py-2.5 text-sm font-medium ${
                    pago.metodo === m ? "border-brand bg-brand-soft text-brand" : "border-neutral-300 bg-white text-neutral-700"
                  }`}
                >
                  {ETIQUETA_METODO[m].split(" ")[0]}
                </button>
              ))}
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {pago.partes.map((x, i) => (
                <div key={i} className="flex items-center gap-2">
                  <select
                    aria-label="Método de pago"
                    value={x.metodo}
                    onChange={(e) => cambiarParte(i, { metodo: e.target.value as MetodoPago })}
                    className="h-11 min-w-0 flex-1 rounded-xl border border-neutral-300 bg-white px-2"
                  >
                    {METODOS_PAGO.map((m) => (
                      <option key={m} value={m}>{ETIQUETA_METODO[m]}</option>
                    ))}
                  </select>
                  <input
                    aria-label="Monto"
                    inputMode="decimal"
                    placeholder="0.00"
                    value={x.monto}
                    onChange={(e) => cambiarParte(i, { monto: e.target.value.replace(/[^\d.,]/g, "") })}
                    className="h-11 w-28 rounded-xl border border-neutral-300 bg-white px-3 text-right tabular-nums outline-none focus:border-brand"
                  />
                  {pago.partes.length > 2 && (
                    <button type="button" aria-label="Quitar pago" onClick={() => onPago({ ...pago, partes: pago.partes.filter((_, k) => k !== i) })} className="rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100">
                      ✕
                    </button>
                  )}
                </div>
              ))}
              {pago.partes.length < 4 && (
                <button
                  type="button"
                  onClick={() => onPago({ ...pago, partes: [...pago.partes, { metodo: "otro", monto: restante > 0 ? String(restante) : "" }] })}
                  className="self-start text-sm font-medium text-brand"
                >
                  + Agregar otro método
                </button>
              )}
              <p
                role="status"
                className={`text-sm font-medium ${restante === 0 ? "text-green-700" : restante > 0 ? "text-amber-800" : "text-red-700"}`}
              >
                {restante === 0 ? "✓ Pagos completos" : restante > 0 ? `Falta asignar ${soles(restante)}` : `Se pasó por ${soles(-restante)}`}
              </p>
            </div>
          )}
        </fieldset>

        {yapeVerificado && (pago.combinado ? pago.partes.some((x) => x.metodo === "yape") : pago.metodo === "yape") && (
          <p className="rounded-xl bg-sky-50 p-3 text-sm text-sky-900">
            El Yape se verifica con PayHub: la venta quedará en <strong>Cobros en espera</strong> hasta confirmar el pago, y podrás seguir vendiendo.
          </p>
        )}

        <button
          type="button"
          onClick={onContinuar}
          disabled={!valido}
          className="rounded-xl bg-accent p-4 text-lg font-semibold text-accent-fg disabled:opacity-40"
        >
          Continuar
        </button>
        {onAtras && (
          <button type="button" onClick={onAtras} className="p-2 text-neutral-500">
            Atrás
          </button>
        )}
      </div>
    </section>
  );
}
