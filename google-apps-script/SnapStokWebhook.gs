/**
 * ============================================================================
 * SnapStok AI v4 — Google Drive & Google Sheets Apps Script Webhook
 * ============================================================================
 * Fungsi automatik apabila resit diimbas:
 * 1. Simpan GAMBAR RESIT terus ke folder Google Drive:
 *    "SnapStok AI - Resit Pembekal/<Nama Kedai>/<Tarikh>_<NoResit>.jpg"
 * 2. Rekod maklumat resit + pautan gambar Google Drive ke helaian "Resit_Imbasan".
 * 3. Rekod SEMUA senarai barang (siap tukar Karton ke Unit Runcit) ke helaian "Stok_Inventori".
 * 4. Rekod Buku 555 & bayaran FPX ke helaian masing-masing.
 *
 * Cara pasang (Untuk Pentadbir Sistem / Pemilik Akaun Google Drive):
 * 1. Buka Google Sheets baru di Google Drive anda.
 * 2. Klik menu Extensions -> Apps Script.
 * 3. Padam kod sedia ada dan tampal keseluruhan fail ini.
 * 4. Klik Deploy -> New deployment -> Web app:
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 5. Beri kebenaran Google Drive & Google Sheets apabila diminta.
 * 6. Salin Web App URL dan masukkan ke Vercel Environment Variables:
 *    GOOGLE_SHEETS_WEBHOOK_URL=https://script.google.com/macros/s/.../exec
 * ============================================================================
 */

var WEBHOOK_SECRET = ''; // Biarkan kosong atau samakan dengan GOOGLE_SHEETS_WEBHOOK_SECRET
var ROOT_DRIVE_FOLDER_NAME = 'SnapStok AI - Resit Pembekal';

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

function getOrCreateFolder(parent, folderName) {
  var safeName = String(folderName || 'Kedai Runcit').replace(/[\/\\:*?"<>|]/g, '_');
  var iter = parent ? parent.getFoldersByName(safeName) : DriveApp.getFoldersByName(safeName);
  if (iter.hasNext()) {
    return iter.next();
  }
  return parent ? parent.createFolder(safeName) : DriveApp.createFolder(safeName);
}

function saveReceiptImageToDrive(storeName, receiptDate, receiptNo, imageBase64, mimeType) {
  if (!imageBase64) return '';
  try {
    var rootFolder = getOrCreateFolder(null, ROOT_DRIVE_FOLDER_NAME);
    var storeFolder = getOrCreateFolder(rootFolder, storeName);
    var bytes = Utilities.base64Decode(imageBase64);
    var ext = mimeType && mimeType.indexOf('png') !== -1 ? 'png' : 'jpg';
    var fileName = (receiptDate || 'resit') + '_' + (receiptNo || Date.now()) + '.' + ext;
    var blob = Utilities.newBlob(bytes, mimeType || 'image/jpeg', fileName);
    var file = storeFolder.createFile(blob);
    return file.getUrl();
  } catch (err) {
    return '';
  }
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
      // 1. Simpan gambar resit ke Google Drive
      var driveUrl = saveReceiptImageToDrive(
        storeName,
        data.receiptDate,
        data.receiptNo,
        data.imageBase64,
        data.mimeType
      );

      // 2. Simpan rekod resit ke helaian Resit_Imbasan
      var receiptSheet = getOrCreateSheet(ss, 'Resit_Imbasan', [
        'Masa',
        'Kedai',
        'Pembekal',
        'No_Resit',
        'Tarikh_Resit',
        'Jumlah_RM',
        'Bilangan_Item',
        'Pautan_Gambar_Google_Drive',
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
        driveUrl,
        data.fingerprint || ''
      ]);

      // 3. Simpan SEMUA senarai barang ke helaian Stok_Inventori
      if (Array.isArray(data.items) && data.items.length > 0) {
        var stockSheet = getOrCreateSheet(ss, 'Stok_Inventori', [
          'Masa',
          'Kedai',
          'Pembekal',
          'Nama_Produk',
          'Kategori',
          'Karton',
          'Unit_Per_Karton',
          'Jumlah_Unit',
          'Kos_Karton_RM',
          'Kos_Seunit_RM',
          'Harga_Jual_RM',
          'Tarikh_Luput',
          'Pautan_Resit_Drive'
        ]);

        data.items.forEach(function (item) {
          stockSheet.appendRow([
            timestamp,
            storeName,
            data.supplierName || '',
            item.productName || '',
            item.category || 'Barangan Runcit',
            Number(item.cartonQty || 1),
            Number(item.unitsPerCarton || 1),
            Number(item.totalUnits || 1),
            Number(item.cartonCost || 0).toFixed(2),
            Number(item.unitCost || 0).toFixed(2),
            Number(item.sellingPrice || 0).toFixed(2),
            item.expiryDate || '',
            driveUrl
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
    JSON.stringify({ ok: true, service: 'SnapStok AI v4 Google Drive & Sheets Webhook' })
  ).setMimeType(ContentService.MimeType.JSON);
}
