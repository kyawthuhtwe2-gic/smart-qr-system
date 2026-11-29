/** Safe download filename, e.g. "Table 01" -> "Table-01-QR.png". */
export function qrFilename(tableNumber, id) {
  const slug = String(tableNumber)
    .trim()
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${slug || `Table-${id}`}-QR.png`;
}
