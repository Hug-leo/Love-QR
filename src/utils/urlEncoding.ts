import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from "lz-string";
import type { LoveData } from "../types/love";

/**
 * The MVP has no backend, so the entire message payload must round-trip
 * through the URL itself. Plain base64 JSON works but produces long URLs,
 * which makes the QR code denser (more modules -> harder to scan, especially
 * on small screens or printed materials). lz-string's compression shrinks
 * typical love-note payloads by 40-60%, so we get a simpler, more reliable
 * QR code for free. `compressToEncodedURIComponent` also guarantees a
 * URL-safe alphabet, so no extra escaping is needed.
 */
export function encodeLoveData(data: LoveData): string {
  return compressToEncodedURIComponent(JSON.stringify(data));
}

/**
 * Decoding is untrusted input: the string comes from a URL that could be
 * hand-edited, truncated, or forwarded from an old/incompatible version.
 * Returns null on any failure instead of throwing, so callers can render a
 * friendly fallback rather than crashing the page.
 */
export function decodeLoveData(encoded: string): LoveData | null {
  try {
    const json = decompressFromEncodedURIComponent(encoded);
    if (!json) return null;

    const parsed: unknown = JSON.parse(json);
    if (!isLoveData(parsed)) return null;

    return {
      name: parsed.name.trim(),
      messages: parsed.messages.map((m) => m.trim()).filter(Boolean),
      subtitle: parsed.subtitle?.trim() || undefined,
    };
  } catch {
    return null;
  }
}

function isLoveData(value: unknown): value is LoveData {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;

  const hasValidName = typeof candidate.name === "string" && candidate.name.trim().length > 0;
  const hasValidMessages =
    Array.isArray(candidate.messages) &&
    candidate.messages.length > 0 &&
    candidate.messages.every((m) => typeof m === "string" && m.trim().length > 0);
  const hasValidSubtitle = candidate.subtitle === undefined || typeof candidate.subtitle === "string";

  return hasValidName && hasValidMessages && hasValidSubtitle;
}

export function buildLoveUrl(data: LoveData): string {
  const encoded = encodeLoveData(data);
  return `${window.location.origin}/love?data=${encoded}`;
}
