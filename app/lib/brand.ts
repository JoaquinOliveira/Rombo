// Colores del club: a partir de uno, arma el acento (legible sobre fondo oscuro) y su versión oscura (legible sobre papel).
const hexToRgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const rgbToHex = (c: number[]) => "#" + c.map((x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, "0")).join("");
const lum = (c: number[]) => {
  const [r, g, b] = c.map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const contrast = (a: number[], b: number[]) => {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x! + 0.05) / (y! + 0.05);
};
const mix = (c: number[], to: number[], t: number) => c.map((v, i) => v + (to[i]! - v) * t);

const INK = hexToRgb("#121a2b");
const PAPER = hexToRgb("#f5f3ec");

export const isHex = (h: string) => /^#[0-9a-fA-F]{6}$/.test(h);

/** Variables CSS para pintar la app con el color del club (vacío = colores de Rombo). */
export function brandVars(color: string | null | undefined): Record<string, string> {
  if (!color || !isHex(color)) return {};
  const base = hexToRgb(color);
  const WHITE = [255, 255, 255];
  // Light from dark backgrounds (e.g. the start banner).
  let light = base;
  for (let t = 0; contrast(light, INK) < 4.5 && t <= 1; t += 0.05) light = mix(base, WHITE, t);
  let dark = base;
  for (let t = 0; contrast(dark, PAPER) < 4.5 && t <= 1; t += 0.05) dark = mix(base, INK, t);
  // Strong colors (dark blue, green, red) are used as-is with white text.
  if (contrast(base, WHITE) >= 4.5) return { "--color-orange": rgbToHex(base), "--color-rust": rgbToHex(dark), "--color-on-accent": "#ffffff", "--color-accent-light": rgbToHex(light) };
  let accent = base;
  for (let t = 0; contrast(accent, INK) < 4.5 && t <= 1; t += 0.05) accent = mix(base, [255, 255, 255], t);
  return { "--color-orange": rgbToHex(accent), "--color-rust": rgbToHex(dark), "--color-accent-light": rgbToHex(light) };
}

/** Achica una imagen a un cuadrado de hasta 256 px y la devuelve como data URL liviana. */
export async function shrinkLogo(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, bad) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => bad(new Error("No se pudo leer la imagen."));
      i.src = url;
    });
    const side = Math.min(256, Math.max(img.width, img.height));
    const k = side / Math.max(img.width, img.height);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * k);
    canvas.height = Math.round(img.height * k);
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    let out = canvas.toDataURL("image/png");
    if (out.length > 140000) out = canvas.toDataURL("image/webp", 0.85);
    if (out.length > 140000) throw new Error("La imagen es muy pesada. Probá con una más chica.");
    return out;
  } finally {
    URL.revokeObjectURL(url);
  }
}
