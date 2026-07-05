import { useState } from "react";
import { QRGenerator } from "../components/QRGenerator";
import { buildLoveUrl } from "../utils/urlEncoding";
import { LOVE_DATA_LIMITS } from "../types/love";

const EMPTY_MESSAGES = ["", "", ""];

export function CreatePage() {
  const [name, setName] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [messages, setMessages] = useState<string[]>(EMPTY_MESSAGES);
  const [copied, setCopied] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const trimmedName = name.trim();
  const cleanMessages = messages.map((m) => m.trim()).filter(Boolean);
  const isValid = trimmedName.length > 0 && cleanMessages.length > 0;

  const loveUrl = isValid
    ? buildLoveUrl({ name: trimmedName, messages: cleanMessages, subtitle: subtitle.trim() || undefined })
    : null;

  function updateMessage(index: number, value: string) {
    setMessages((prev) => prev.map((m, i) => (i === index ? value : m)));
  }

  function addMessage() {
    setMessages((prev) => (prev.length >= LOVE_DATA_LIMITS.maxMessages ? prev : [...prev, ""]));
  }

  function removeMessage(index: number) {
    setMessages((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleCopy() {
    if (!loveUrl) return;
    try {
      await navigator.clipboard.writeText(loveUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard API unavailable (e.g. insecure context) — user can still select the link text manually */
    }
  }

  return (
    <div className="create-page">
      <header className="create-page__intro">
        <p className="create-page__eyebrow">Love QR</p>
        <h1>Turn your words into a scannable moment</h1>
        <p className="create-page__subtitle">
          Write a few lines for someone you love. We'll turn them into a QR code that opens a full-screen
          animated experience the moment it's scanned.
        </p>
      </header>

      <div className="create-page__layout">
        <form
          className="love-form"
          onSubmit={(e) => {
            e.preventDefault();
            setSubmitted(true);
          }}
        >
          <label className="love-form__field">
            <span>Partner's name</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={LOVE_DATA_LIMITS.nameMaxLength}
              placeholder="Vy"
            />
          </label>
          {submitted && !trimmedName && <p className="love-form__error">Please enter a name.</p>}

          <fieldset className="love-form__field">
            <legend>Messages</legend>
            {messages.map((message, index) => (
              <div className="love-form__message-row" key={index}>
                <input
                  type="text"
                  value={message}
                  onChange={(e) => updateMessage(index, e.target.value)}
                  maxLength={LOVE_DATA_LIMITS.messageMaxLength}
                  placeholder={`Message ${index + 1}`}
                />
                {messages.length > 1 && (
                  <button
                    type="button"
                    className="love-form__remove-btn"
                    onClick={() => removeMessage(index)}
                    aria-label={`Remove message ${index + 1}`}
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
            {messages.length < LOVE_DATA_LIMITS.maxMessages && (
              <button type="button" className="love-form__add-btn" onClick={addMessage}>
                + Add another message
              </button>
            )}
          </fieldset>
          {submitted && cleanMessages.length === 0 && (
            <p className="love-form__error">Please enter at least one message.</p>
          )}

          <label className="love-form__field">
            <span>Subtitle (optional)</span>
            <input
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              maxLength={LOVE_DATA_LIMITS.subtitleMaxLength}
              placeholder="Hung"
            />
          </label>

          <button type="submit" className="love-form__submit-btn">
            Generate QR code
          </button>
        </form>

        <aside className="create-page__result">
          {loveUrl ? (
            <>
              <div className="create-page__qr-wrapper">
                <QRGenerator value={loveUrl} />
              </div>
              <div className="create-page__link-row">
                <input type="text" readOnly value={loveUrl} onFocus={(e) => e.target.select()} />
                <button type="button" onClick={handleCopy}>
                  {copied ? "Copied!" : "Copy link"}
                </button>
              </div>
              <p className="create-page__hint">Scan with a phone camera to preview the experience.</p>
            </>
          ) : (
            <p className="create-page__placeholder">
              Fill in a name and at least one message to generate your QR code.
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}
