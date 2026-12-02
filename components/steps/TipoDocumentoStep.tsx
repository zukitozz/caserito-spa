import type { TipoDocumento } from "@/lib/perfiles/schema";

const ETIQUETAS: Record<TipoDocumento, { titulo: string; detalle: string }> = {
  nota_despacho: { titulo: "Nota de despacho", detalle: "Documento interno" },
  boleta: { titulo: "Boleta", detalle: "Consumidor final" },
  factura: { titulo: "Factura", detalle: "Requiere RUC" },
};

export function TipoDocumentoStep({
  permitidos,
  onElegir,
  onAtras,
}: {
  permitidos: TipoDocumento[];
  onElegir: (d: TipoDocumento) => void;
  onAtras?: () => void;
}) {
  return (
    <section className="mx-auto flex w-full max-w-md flex-col gap-3 p-4">
      <h1 className="text-xl font-semibold">¿Qué documento deseas emitir?</h1>
      {permitidos.map((d) => (
        <button
          key={d}
          onClick={() => onElegir(d)}
          className="rounded-2xl border border-neutral-300 bg-white p-5 text-left shadow-sm active:bg-brand-soft"
        >
          <span className="block text-lg font-semibold">{ETIQUETAS[d].titulo}</span>
          <span className="text-sm text-neutral-500">{ETIQUETAS[d].detalle}</span>
        </button>
      ))}
      {onAtras && (
        <button onClick={onAtras} className="p-2 text-neutral-500">
          Atrás
        </button>
      )}
    </section>
  );
}
