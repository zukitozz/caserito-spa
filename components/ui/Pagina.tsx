import Link from "next/link";
import type { ReactNode } from "react";
import { IconoAtras } from "./Iconos";

/** Contenedor estándar de página: ancho acotado en escritorio, título y acciones opcionales. */
export function Pagina({
  titulo,
  subtitulo,
  volver,
  acciones,
  children,
}: {
  titulo: string;
  subtitulo?: string;
  volver?: string;
  acciones?: ReactNode;
  children: ReactNode;
}) {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-5 p-4 md:p-8 lg:max-w-[1400px]">
      <header className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2">
          {volver && (
            <Link href={volver} aria-label="Volver" className="-ml-2 mt-0.5 rounded-lg p-1.5 text-neutral-600 hover:bg-neutral-100">
              <IconoAtras />
            </Link>
          )}
          <div>
            <h1 className="text-2xl font-semibold">{titulo}</h1>
            {subtitulo && <p className="text-sm text-neutral-500">{subtitulo}</p>}
          </div>
        </div>
        {acciones}
      </header>
      {children}
    </main>
  );
}

/** Botón de acción principal (color de acento). */
export const claseBotonAccion =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-accent-fg disabled:opacity-40";
/** Botón secundario (contorno). */
export const claseBotonSecundario =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-sm font-medium text-neutral-800 hover:bg-neutral-50";
