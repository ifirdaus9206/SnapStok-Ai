/**
 * ============================================================================
 * SnapStok AI v4 — Google Sheets Apps Script Webhook
 * ============================================================================
 * Cara pasang (Untuk Pentadbir Sistem / Pemilik SaaS sahaja):
 * 1. Buka Google Sheets baru di Google Drive.
 * 2. Klik menu Extensions -> Apps Script.
 * 3. Padam kod sedia ada dan tampal keseluruhan fail ini.
 * 4. (Pilihan) Tetapkan WEBHOOK_SECRET yang sama dengan GOOGLE_SHEETS_WEBHOOK_SECRET di Vercel.
 * 5. Klik Deploy -> New deployment -> Web app:
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 6. Salin Web App URL dan masukkan ke pemboleh ubah persekitaran pelayan:
 *    GOOGLE_SHEETS_WEBHOOK_URL=https://script.google.com/macros/s/.../exec
 * ============================================================================
 */

var WEBHOOK_SECRET = ''; // Biarkan kosong atau samakan dengan GOOGLE_SHEETS_WEBHOOK_SECRET

function getOrCreateSheet(ss, name, headers) {
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    sheet.appendRow(headers);
    sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold').setBackground('#ecfdf5');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function doPost(e) {
  try {
    var raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    var payload = JSON.parse(raw);

    if (WEBHOOK_SECRET && payload.secret !== WEBHOOK_SECRET) {
      return ContentService.createTextOutput(
        JSON.stringify({ ok: false, error: 'Unauthorized secret' })
      ).setMimeType(ContentService.MimeType.JSON);
    }

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var eventType = payload.event || 'unknown';
    var storeName = payload.storeName || 'Kedai Runcit';
    var timestamp = payload.timestamp || new Date().toISOString();
    var data = payload.data || {};

    if (eventType === 'receipt_scanned') {
      var receiptSheet = getOrCreateSheet(ss, 'Resit_Imbasan', [
        'Masa',
        'Kedai',
        'Pembekal',
        'No_Resit',
        'Tarikh_Resit',
        'Jumlah_RM',
        'Bilangan_Item',
        'Cap_Jari_Anti_Berganda'
      ]);

      receiptSheet.appendRow([
        timestamp,
        storeName,
        data.supplierName || '',
        data.receiptNo || '',
        data.receiptDate || '',
        Number(data.totalAmount || 0).toFixed(2),
        Number(data.itemsCount || 0),
        data.fingerprint || ''
      ]);

      if (Array.isArray(data.items) && data.items.length > 0) {
        var stockSheet = getOrCreateSheet(ss, 'Stok_Inventori', [
          'Masa',
          'Kedai',
          'Nama_Produk',
          'Kategori',
          'Karton',
          'Unit_Per_Karton',
          'Jumlah_Unit',
          'Kos_Karton_RM',
          'Kos_Seunit_RM',
          'Harga_Jual_RM',
          'Tarikh_Luput'
        ]);

        data.items.forEach(function (item) {
          stockSheet.appendRow([
            timestamp,
            storeName,
            item.productName || '',
            item.category || 'Barangan Runcit',
            Number(item.cartonQty || 1),
            Number(item.unitsPerCarton || 1),
            Number(item.totalUnits || 1),
            Number(item.cartonCost || 0).toFixed(2),
            Number(item.unitCost || 0).toFixed(2),
            Number(item.sellingPrice || 0).toFixed(2),
            item.expiryDate || ''
          ]);
        });
      }
    } else if (eventType === 'buku555_updated') {
      var bukuSheet = getOrCreateSheet(ss, 'Buku_555', [
        'Masa',
        'Kedai',
        'Nama_Pelanggan',
        'Telefon',
        'Catatan',
        'Jumlah_Hutang_RM',
        'Sudah_Bayar_RM',
        'Baki_RM',
        'Status'
      ]);

      bukuSheet.appendRow([
        timestamp,
        storeName,
        data.customerName || '',
        data.customerPhone || '',
        data.notes || '',
        Number(data.totalAmount || 0).toFixed(2),
        Number(data.paidAmount || 0).toFixed(2),
        Number(data.balance || 0).toFixed(2),
        data.status || 'unpaid'
      ]);
    } else if (eventType === 'payment_confirmed') {
      var paySheet = getOrCreateSheet(ss, 'Langganan_FPX', [
        'Masa',
        'Kedai',
        'Order_ID',
        'Bill_Code',
        'Pelan',
        'Jumlah_RM',
        'Tamat_Rolling_30_Hari',
        'Tamat_Ehsan_3_Hari'
      ]);

      paySheet.appendRow([
        timestamp,
        storeName,
        data.orderId || '',
        data.billCode || '',
        data.planTier || '',
        Number(data.amountRm || 0).toFixed(2),
        data.subscriptionEndsAt || '',
        data.graceEndsAt || ''
      ]);
    }

    return ContentService.createTextOutput(
      JSON.stringify({ ok: true, event: eventType })
    ).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(
      JSON.stringify({ ok: false, error: String(err) })
    ).setMimeType(ContentService.MimeType.JSON);
  }
}

function doGet() {
  return ContentService.createTextOutput(
    JSON.stringify({ ok: true, service: 'SnapStok AI v4 Google Sheets Webhook' })
  ).setMimeType(ContentService.MimeType.JSON);
}
