const fechaHora = new Intl.DateTimeFormat("es-PE", { dateStyle: "short", timeStyle: "short" });
const fecha = new Intl.DateTimeFormat("es-PE", { dateStyle: "medium" });

export const formatoFechaHora = (v: string | Date | null | undefined) => (v ? fechaHora.format(new Date(v)) : "—");
export const formatoFecha = (v: string | Date | null | undefined) => (v ? fecha.format(new Date(v)) : "—");
export const formatoSoles = (v: number | null | undefined) =>
  v === null || v === undefined ? "—" : `S/ ${v.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
