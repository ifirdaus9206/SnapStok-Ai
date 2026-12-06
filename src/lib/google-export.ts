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

function escapeHtml(str: unknown): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function printReportAsPdf(params: {
  title: string;
  subtitle: string;
  headers: string[];
  rows: (string | number)[][];
  footerNote?: string;
}): boolean {
  if (typeof window === 'undefined') return false;
  const win = window.open('', '_blank', 'width=900,height=700');
  if (!win) return false;

  const html = `<!DOCTYPE html>
<html lang="ms">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(params.title)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; padding: 28px; }
    h1 { font-size: 20px; margin: 0 0 4px; color: #065f46; }
    .sub { font-size: 12px; color: #475569; margin-bottom: 18px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { border: 1px solid #cbd5e1; padding: 8px 10px; text-align: left; }
    th { background: #ecfdf5; color: #065f46; font-weight: 700; }
    tr:nth-child(even) td { background: #f8fafc; }
    .foot { margin-top: 18px; font-size: 11px; color: #64748b; }
    @media print { body { padding: 0; } }
  </style>
</head>
<body>
  <h1>${escapeHtml(params.title)}</h1>
  <div class="sub">${escapeHtml(params.subtitle)}</div>
  <table>
    <thead><tr>${params.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('')}</tr></thead>
    <tbody>
      ${params.rows
        .map(
          (row) =>
            `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`
        )
        .join('')}
    </tbody>
  </table>
  <div class="foot">${escapeHtml(
    params.footerNote || 'Dijana oleh SnapStok AI v4 — Simpan sebagai PDF melalui dialog cetak.'
  )}</div>
  <script>window.onload = function(){ window.print(); };</script>
</body>
</html>`;

  win.document.open();
  win.document.write(html);
  win.document.close();
  return true;
}

