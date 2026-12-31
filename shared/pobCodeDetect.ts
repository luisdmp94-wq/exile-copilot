/**
 * Reconoce un código exportado de Path of Building 2 pegado en una caja de
 * texto libre (como la del Mentor). Todo flujo zlib en base64 o base64url
 * empieza por `eN`, `eJ`, `eF` o `eA` (cabecera `0x78` + nivel de compresión),
 * no lleva espacios y supera con creces las 60 letras, incluso si un campo de
 * 500 letras lo ha cortado.
 */
export function looksLikePastedPobCode(value: string): boolean {
  const trimmed = value.trim();
  return /^e[AFJN][A-Za-z0-9+/_-]{58,}={0,2}$/.test(trimmed);
}
