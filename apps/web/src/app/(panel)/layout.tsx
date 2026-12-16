import { Suspense } from "react";
import { Cargando } from "@/components/comunes";
import { PanelShell } from "@/components/panel-shell";

/**
 * Todo el panel requiere sesión y se dibuja en el navegador con datos de la API.
 * Suspense permite que Next (Cache Components) envíe primero el esqueleto.
 */
export default function PanelLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense fallback={<div className="p-8"><Cargando filas={6} /></div>}>
      <PanelShell>{children}</PanelShell>
    </Suspense>
  );
}
