export const DEFAULT_PHOTO_CREDIT = "© BoboNews / BoboProd";

export function photoCredit(value?: string | null) {
  const credit = value?.trim();
  return !credit || /^(?:photo\s*)?d\.?\s*r\.?$/i.test(credit) ? DEFAULT_PHOTO_CREDIT : credit.replace(/^Photo\s+DR\s*\/\s*/i, "Source : ");
}

export function imageQualityWarnings(width: number, height: number): string[] {
  if (!(width > 0 && height > 0)) return ["Dimensions de l’image illisibles."];
  const warnings: string[] = [];
  if (width < 800) warnings.push(`Image trop petite (${width} px) : privilégiez au moins 800 px de large.`);
  const ratio = width / height;
  if (![16 / 9, 3 / 2].some((target) => Math.abs(ratio / target - 1) <= 0.12)) {
    warnings.push("Cadrage éloigné des formats 16:9 ou 3:2 : vérifiez le recadrage de la vignette.");
  }
  return warnings;
}

export async function inspectImageFile(file: File) {
  const bitmap = await createImageBitmap(file);
  try { return imageQualityWarnings(bitmap.width, bitmap.height); }
  finally { bitmap.close(); }
}
