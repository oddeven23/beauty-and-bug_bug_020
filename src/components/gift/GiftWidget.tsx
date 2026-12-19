import { useState } from "react";
import { downloadGiftZip, GIFT_FILENAME } from "../../lib/zip";

/** Small parked gift on the left edge of the normal website. Re-downloads the same harmless ZIP. */
export default function GiftWidget() {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        await downloadGiftZip();
        setDone(true);
      }}
      aria-label={`Download your complimentary gift ${GIFT_FILENAME}`}
      title={done ? "Downloaded. Enjoy the nothing!" : "Your complimentary gift is still here 🎁"}
      className="fixed bottom-24 left-2 z-40 flex h-11 w-11 items-center justify-center rounded-full border border-[#e8a33d]/60 bg-white text-2xl shadow-lg transition hover:scale-110 sm:bottom-28"
    >
      🎁
      {!done && (
        <span className="absolute -right-0.5 -top-0.5 flex h-3 w-3">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#8c1d2c] opacity-60" />
          <span className="relative inline-flex h-3 w-3 rounded-full bg-[#8c1d2c] ring-2 ring-white" />
        </span>
      )}
    </button>
  );
}
