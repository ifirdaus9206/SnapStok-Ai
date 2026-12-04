/**
 * Eksport terus ke Google Drive & Google Sheets milik pelanggan sendiri
 * (Tiada Apps Script, tiada tetapan API — guna Web Share API di telefon & muat turun CSV/TSV di komputer)
 */

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsvContent(headers: string[], rows: (string | number)[][]): string {
  const bom = '\uFEFF'; // UTF-8 BOM supaya Google Sheets & Excel paparkan aksara dengan betul
  const headerLine = headers.map(escapeCsvCell).join(',');
  const bodyLines = rows.map((row) => row.map(escapeCsvCell).join(','));
  return bom + [headerLine, ...bodyLines].join('\r\n');
}

export async function shareOrDownloadCsvForGoogleDrive(params: {
  fileName: string;
  title: string;
  headers: string[];
  rows: (string | number)[][];
}): Promise<'shared' | 'downloaded'> {
  const csv = buildCsvContent(params.headers, params.rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const file = new File([blob], params.fileName, { type: 'text/csv' });

  // Di telefon Android / iPhone: terus buka menu Kongsi -> pilih Google Drive atau Google Sheets!
  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({
        title: params.title,
        text: `${params.title} — sedia disimpan ke Google Drive / Google Sheets anda.`,
        files: [file],
      });
      return 'shared';
    } catch {
      // Jika pengguna batal menu kongsi, jatuh ke muat turun biasa
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = params.fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return 'downloaded';
}

export async function copyTableForGoogleSheets(
  headers: string[],
  rows: (string | number)[][]
): Promise<boolean> {
  const tsv = [
    headers.join('\t'),
    ...rows.map((r) => r.map((v) => String(v ?? '').replace(/\t|\r|\n/g, ' ')).join('\t')),
  ].join('\n');

  try {
    await navigator.clipboard.writeText(tsv);
    return true;
  } catch {
    return false;
  }
}

export async function shareOrDownloadReceiptImage(
  dataUrl: string,
  fileName: string,
  title: string
): Promise<'shared' | 'downloaded'> {
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  const file = new File([blob], fileName, { type: blob.type || 'image/jpeg' });

  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({
        title,
        text: `Gambar resit ${title} dari SnapStok AI`,
        files: [file],
      });
      return 'shared';
    } catch {
      // fallback download
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  return 'downloaded';
}
