import { Link } from "react-router-dom";

/** Small persistent call-to-action so a scanner can create their own experience. Kept
 * outside the canvases entirely — it's plain DOM/CSS, no reason to touch canvas APIs for it. */
export function LoveControls() {
  return (
    <Link to="/" className="love-controls__cta">
      Create your own ❤
    </Link>
  );
}
