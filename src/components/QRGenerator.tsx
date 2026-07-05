import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";

interface QRGeneratorProps {
  value: string;
  size?: number;
}

/** Renders `value` as a QR code on canvas. Isolated from CreatePage's form
 * state so it only re-renders when the encoded URL actually changes. */
export function QRGenerator({ value, size = 240 }: QRGeneratorProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let cancelled = false;

    QRCode.toCanvas(canvas, value, {
      width: size,
      margin: 2,
      color: { dark: "#1a0b2e", light: "#ffffff" },
    }).catch((err: unknown) => {
      if (!cancelled) setError(err instanceof Error ? err.message : "Failed to generate QR code");
    });

    return () => {
      cancelled = true;
    };
  }, [value, size]);

  if (error) {
    return <p className="qr-generator__error">Could not generate QR code: {error}</p>;
  }

  return <canvas ref={canvasRef} className="qr-generator__canvas" role="img" aria-label="QR code linking to your love page" />;
}
