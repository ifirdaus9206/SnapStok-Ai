import { Buku555Entry, InventoryItem, ReceiptRecord } from '@/types';

function daysFromToday(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

export function getInitialDemoInventory(): InventoryItem[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'demo-inv-1',
      receiptId: 'demo-rcpt-1',
      productName: 'Milo Activ-Go 200ml (Kotak)',
      category: 'Minuman',
      supplierName: 'Pemborong Maju Jaya Sdn Bhd',
      cartonQty: 2,
      unitsPerCarton: 24,
      totalUnits: 48,
      unitLabel: 'kotak',
      cartonCost: 43.2,
      unitCost: 1.8,
      sellingPrice: 2.5,
      expiryDate: daysFromToday(18),
      lowStockThreshold: 12,
      updatedAt: now,
      isDemo: true,
    },
    {
      id: 'demo-inv-2',
      receiptId: 'demo-rcpt-1',
      productName: 'Maggi Kari 5+1 Pek',
      category: 'Makanan Segera',
      supplierName: 'Pemborong Maju Jaya Sdn Bhd',
      cartonQty: 1,
      unitsPerCarton: 12,
      totalUnits: 12,
      unitLabel: 'pek',
      cartonCost: 54.0,
      unitCost: 4.5,
      sellingPrice: 5.8,
      expiryDate: daysFromToday(5),
      lowStockThreshold: 6,
      updatedAt: now,
      isDemo: true,
    },
    {
      id: 'demo-inv-3',
      receiptId: 'demo-rcpt-1',
      productName: 'Susu Pekat Manis F&N 500g',
      category: 'Barangan Dapur',
      supplierName: 'Pemborong Maju Jaya Sdn Bhd',
      cartonQty: 1,
      unitsPerCarton: 48,
      totalUnits: 48,
      unitLabel: 'tin',
      cartonCost: 144.0,
      unitCost: 3.0,
      sellingPrice: 3.8,
      expiryDate: daysFromToday(120),
      lowStockThreshold: 10,
      updatedAt: now,
      isDemo: true,
    },
    {
      id: 'demo-inv-4',
      receiptId: 'demo-rcpt-1',
      productName: 'Roti Gardenia Original Classic',
      category: 'Roti & Bakeri',
      supplierName: 'Gardenia Bakeries',
      cartonQty: 1,
      unitsPerCarton: 10,
      totalUnits: 4,
      unitLabel: 'buku',
      cartonCost: 27.0,
      unitCost: 2.7,
      sellingPrice: 3.2,
      expiryDate: daysFromToday(-1),
      lowStockThreshold: 5,
      updatedAt: now,
      isDemo: true,
    },
  ];
}

export function getInitialDemoReceipts(): ReceiptRecord[] {
  return [
    {
      id: 'demo-rcpt-1',
      supplierName: 'Pemborong Maju Jaya Sdn Bhd',
      receiptNo: 'INV-2026-0812',
      receiptDate: daysFromToday(-2),
      totalAmount: 284.4,
      imageHash: 'demo-hash-001',
      receiptFingerprint: 'pemborongmajujayasdnbhd|inv20260812|demo|284.40',
      itemsCount: 3,
      createdAt: new Date().toISOString(),
      isDemo: true,
    },
  ];
}

export function getInitialDemoBuku555(): Buku555Entry[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'demo-b555-1',
      customerName: 'Mak Cik Kiah (Lorong 3)',
      customerPhone: '0123456789',
      notes: 'Beras 10kg, minyak masak 5kg, gula 2kg',
      totalAmount: 68.5,
      paidAmount: 20.0,
      status: 'partial',
      dueDate: daysFromToday(3),
      createdAt: now,
      payments: [
        {
          id: 'demo-pay-1',
          amount: 20.0,
          paymentMethod: 'Tunai',
          note: 'Bayaran pendahuluan',
          paidAt: now,
        },
      ],
      isDemo: true,
    },
    {
      id: 'demo-b555-2',
      customerName: 'Abang Halim Bengkel',
      customerPhone: '0198765432',
      notes: 'Air mineral 1 karton, roti & kopi tin',
      totalAmount: 35.0,
      paidAmount: 0,
      status: 'unpaid',
      dueDate: daysFromToday(7),
      createdAt: now,
      payments: [],
      isDemo: true,
    },
    {
      id: 'demo-b555-3',
      customerName: 'Kak Nora Kantin',
      customerPhone: '0175544332',
      notes: 'Telur Gred B 2 papan, susu pekat 6 tin',
      totalAmount: 52.8,
      paidAmount: 52.8,
      status: 'paid',
      dueDate: daysFromToday(-1),
      createdAt: now,
      payments: [
        {
          id: 'demo-pay-2',
          amount: 52.8,
          paymentMethod: 'DuitNow QR',
          note: 'Lunas penuh',
          paidAt: now,
        },
      ],
      isDemo: true,
    },
  ];
}
