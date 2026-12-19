import JSZip from "jszip";

export const GIFT_FILENAME = "ZIP_BOMB_4TB.zip";

export const GIFT_TEXT = `Congratulations. You just downloaded 4TB of absolutely nothing.
Remember, kid: don't always believe everything you see on the internet. 💀
`;

/**
 * Builds a tiny, perfectly harmless ZIP (a few hundred bytes) containing a single text file,
 * then triggers a browser download. It is NOT a zip bomb.
 */
export async function downloadGiftZip(): Promise<void> {
  const zip = new JSZip();
  zip.file("4TB_of_nothing.txt", GIFT_TEXT);
  const blob = await zip.generateAsync({ type: "blob", compression: "DEFLATE" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = GIFT_FILENAME;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}
