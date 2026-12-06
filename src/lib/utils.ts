export function formatRM(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `RM ${safe.toLocaleString('en-MY', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDateMY(isoOrDate: string | undefined): string {
  if (!isoOrDate) return '—';
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return isoOrDate;
  return d.toLocaleDateString('ms-MY', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function normalizeMalaysiaPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('60')) return digits;
  if (digits.startsWith('0')) return `6${digits}`;
  return `60${digits}`;
}

export function isValidMalaysiaPhone(phone: string): boolean {
  const norm = normalizeMalaysiaPhone(phone);
  return /^601[0-9]{8,9}$/.test(norm) || /^60[3-9][0-9]{7,8}$/.test(norm);
}

export function maskEmail(email: string): string {
  const trimmed = (email || '').trim();
  const [user, domain] = trimmed.split('@');
  if (!user || !domain) return trimmed || '—';
  const visible = user.slice(0, Math.min(3, user.length));
  return `${visible}***@${domain}`;
}

export function maskPhone(phone: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  if (digits.length < 6) return phone || '—';
  return `${digits.slice(0, 3)}****${digits.slice(-3)}`;
}

export function buildWhatsAppReminderUrl(params: {
  phone: string;
  customerName: string;
  storeName: string;
  balance: number;
  notes?: string;
}): string {
  const waPhone = normalizeMalaysiaPhone(params.phone);
  const message = [
    `Assalamualaikum / Salam sejahtera ${params.customerName},`,
    ``,
    `Ini adalah peringatan mesra dari *${params.storeName}* berkenaan rekod Buku 555 anda.`,
    `Baki semasa: *${formatRM(params.balance)}*`,
    params.notes ? `Catatan: ${params.notes}` : '',
    ``,
    `Terima kasih kerana terus menyokong kedai kami.`,
  ]
    .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
    .join('\n');

  return `https://wa.me/${waPhone}?text=${encodeURIComponent(message)}`;
}

export type ExpiryStatus = 'expired' | 'critical' | 'warning' | 'safe' | 'none';

export interface ExpiryInfo {
  status: ExpiryStatus;
  daysLeft: number | null;
  label: string;
}

export function getExpiryInfo(
  expiryDate: string | undefined,
  criticalDays = 7,
  warningDays = 30
): ExpiryInfo {
  if (!expiryDate) {
    return { status: 'none', daysLeft: null, label: 'Tiada tarikh' };
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const exp = new Date(expiryDate);
  if (Number.isNaN(exp.getTime())) {
    return { status: 'none', daysLeft: null, label: 'Tiada tarikh' };
  }
  exp.setHours(0, 0, 0, 0);

  const safeCritical = Math.max(1, criticalDays);
  const safeWarning = Math.max(safeCritical + 1, warningDays);
  const diffDays = Math.round((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    return {
      status: 'expired',
      daysLeft: diffDays,
      label: `Tamat ${Math.abs(diffDays)} hari lalu`,
    };
  }
  if (diffDays === 0) {
    return { status: 'critical', daysLeft: 0, label: 'Luput hari ini!' };
  }
  if (diffDays <= safeCritical) {
    return { status: 'critical', daysLeft: diffDays, label: `Kritikal (${diffDays} hari lagi)` };
  }
  if (diffDays <= safeWarning) {
    return { status: 'warning', daysLeft: diffDays, label: `Amaran (${diffDays} hari lagi)` };
  }
  return { status: 'safe', daysLeft: diffDays, label: `Selamat (${diffDays} hari)` };
}

export function createReceiptFingerprint(
  supplierName: string,
  receiptNo: string,
  receiptDate: string,
  totalAmount: number
): string {
  const normSupplier = supplierName.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
  const normNo = receiptNo.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
  const normDate = receiptDate.trim();
  const normTotal = Number(totalAmount || 0).toFixed(2);
  return `${normSupplier}|${normNo}|${normDate}|${normTotal}`;
}
