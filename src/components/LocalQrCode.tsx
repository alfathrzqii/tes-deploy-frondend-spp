import { useMemo } from "react";
import { generateQrSvgDataUrl } from "@/lib/qrCodeGenerator";

interface LocalQrCodeProps {
  value: string;
  alt?: string;
  className?: string;
  quietZoneModules?: number;
}

export default function LocalQrCode({
  value,
  alt = "Kode QR Pembayaran",
  className = "w-44 h-44 object-contain mx-auto",
  quietZoneModules = 4,
}: LocalQrCodeProps) {
  const dataUrl = useMemo(() => {
    if (!value) return null;
    try {
      return generateQrSvgDataUrl(value, quietZoneModules);
    } catch (err) {
      console.error("Gagal membuat QR Code lokal:", err);
      return null;
    }
  }, [value, quietZoneModules]);

  if (!dataUrl) {
    return (
      <div className="py-4 px-3 text-center text-[10px] text-rose-500 font-medium">
        Gagal merender QR Code secara lokal.
      </div>
    );
  }

  return <img src={dataUrl} alt={alt} className={className} />;
}
