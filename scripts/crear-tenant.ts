/**
 * Crea o actualiza un negocio (tenant) en la tabla caserito-main.
 *
 *   npm run tenant:crear -- --negocio=bodega-juan --nombre="Bodega Juan" --ruc=20123456789 --pin=4821 \
 *     [--plantilla=basico|catalogo] [--ruc-facturador=20000000001] [--marca=#2f5fe3 --acento=#f97316] [--boleta=B001 --factura=F001 --nota=ND01]
 *
 * Lee CASERITO_TABLE y credenciales de .env.local.
 */
import { hashPin } from "../lib/auth/pin";
import { esColorHex, MARCA_DEFECTO } from "../lib/tema";
import { plantillas } from "../lib/perfiles/plantillas";
import { guardarTenant } from "../lib/tenants/repo";

const args = Object.fromEntries(
  process.argv
    .slice(2)
    .filter((a) => a.startsWith("--"))
    .map((a) => {
      const [k, ...v] = a.slice(2).split("=");
      return [k, v.join("=")];
    }),
);

const falta = ["negocio", "nombre", "ruc", "pin"].filter((k) => !args[k]);
if (falta.length) throw new Error(`Faltan argumentos: ${falta.join(", ")}`);
if (!process.env.CASERITO_TABLE) throw new Error("CASERITO_TABLE no configurada");
if (!/^[a-z0-9-]{2,30}$/.test(args.negocio)) throw new Error("negocio: minúsculas, números y guiones (2-30)");
if (!/^\d{11}$/.test(args.ruc)) throw new Error("ruc debe tener 11 dígitos");
if (args["ruc-facturador"] && !/^\d{11}$/.test(args["ruc-facturador"])) throw new Error("ruc-facturador debe tener 11 dígitos");
if (args.plantilla && !plantillas[args.plantilla]) throw new Error(`plantilla desconocida: ${Object.keys(plantillas).join(", ")}`);
for (const c of [args.marca, args.acento]) if (c && !esColorHex(c)) throw new Error("colores en formato #rrggbb");
if (!/^\d{4}$/.test(args.pin)) throw new Error("pin debe tener 4 dígitos");

async function main() {
  await guardarTenant({
    id: args.negocio,
    nombre: args.nombre,
    ruc: args.ruc,
    rucFacturador: args["ruc-facturador"] || undefined,
    pinHash: hashPin(args.pin),
    perfil: plantillas[args.plantilla ?? "basico"],
    series: {
      boleta: args.boleta ?? "B001",
      factura: args.factura ?? "F001",
      nota_despacho: args.nota ?? "ND01",
    },
    qrPagoKey: null,
    marca: { marca: args.marca ?? MARCA_DEFECTO.marca, acento: args.acento ?? args.marca ?? MARCA_DEFECTO.acento },
  });
  console.log(`Negocio "${args.negocio}" guardado en ${process.env.CASERITO_TABLE}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
