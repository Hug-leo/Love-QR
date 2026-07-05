import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { MatrixRainCanvas } from "../components/MatrixRainCanvas";
import { ParticleTextCanvas } from "../components/ParticleTextCanvas";
import { LoveControls } from "../components/LoveControls";
import { decodeLoveData } from "../utils/urlEncoding";

export function LovePage() {
  const [searchParams] = useSearchParams();
  const encoded = searchParams.get("data");

  const loveData = useMemo(() => (encoded ? decodeLoveData(encoded) : null), [encoded]);

  if (!loveData) {
    return (
      <div className="love-page love-page--fallback">
        <p>This love link looks broken or incomplete.</p>
        <LoveControls />
      </div>
    );
  }

  const messageSequence = [`Gửi ${loveData.name}`, ...loveData.messages, loveData.subtitle].filter(
    (m): m is string => Boolean(m),
  );

  return (
    <div className="love-page">
      <MatrixRainCanvas />
      <ParticleTextCanvas messages={messageSequence} />
      <LoveControls />
    </div>
  );
}
