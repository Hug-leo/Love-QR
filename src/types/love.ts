/** Shape of the data a QR code encodes. Kept intentionally small — every field
 * here rides in the URL query string, so size directly affects QR density. */
export interface LoveData {
  name: string;
  messages: string[];
  subtitle?: string;
}

export const LOVE_DATA_LIMITS = {
  nameMaxLength: 40,
  subtitleMaxLength: 60,
  messageMaxLength: 120,
  maxMessages: 8,
} as const;
