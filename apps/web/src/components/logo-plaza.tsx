import Image from "next/image";
import { cn } from "@/lib/utils";

/** Logo de Plaza Autoservicios (SVG vectorizado, fondo transparente). Proporción 269:105. */
export function LogoPlaza({ className }: { className?: string }) {
  return (
    <Image
      src="/logo-plaza.svg"
      alt="Plaza Autoservicios"
      width={269}
      height={105}
      priority
      unoptimized
      className={cn("h-auto w-40", className)}
    />
  );
}
