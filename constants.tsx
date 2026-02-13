
import React from 'react';

export const DAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];

export const DEFAULT_GROUPS: any[] = [
  { id: 'g1', name: 'A', day1: 'Senin', time1: '15:00', day2: 'Rabu', time2: '15:00', notes: 'Materi Dasar' },
  { id: 'g2', name: 'B', day1: 'Selasa', time1: '15:00', day2: 'Kamis', time2: '15:00', notes: 'Persiapan Ujian' }
];

/**
 * SPREADSHEET CONFIGURATION
 * ID: 1j8zvgc08__A8_B4PPiv6igOmmpoAc4CrSl9VBgwu2yw
 * 
 * CARA MENGHUBUNGKAN:
 * 1. Buka Spreadsheet Anda -> Menu 'Extensions' -> 'Apps Script'
 * 2. Hapus semua kode dan masukkan kode proxy (lihat di bawah)
 * 3. Klik 'Deploy' -> 'New Deployment' -> 'Web App'
 * 4. Set 'Execute as' ke 'Me' dan 'Who has access' ke 'Anyone'
 * 5. Copy URL Web App yang dihasilkan ke GOOGLE_SHEET_API_URL di bawah ini.
 */

export const SPREADSHEET_ID = '1j8zvgc08__A8_B4PPiv6igOmmpoAc4CrSl9VBgwu2yw';
export const GOOGLE_SHEET_API_URL = ''; // Masukkan URL Web App dari Google Apps Script di sini

/* 
--- KODE GOOGLE APPS SCRIPT (Copy ke Apps Script Anda) ---

function doGet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheets = ss.getSheets();
  const data = {};
  
  sheets.forEach(sheet => {
    const values = sheet.getDataRange().getValues();
    const headers = values.shift();
    data[sheet.getName()] = values.map(row => {
      const obj = {};
      headers.forEach((h, i) => obj[h] = row[i]);
      return obj;
    });
  });
  
  return ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  const params = JSON.parse(e.postData.contents);
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  
  // Logic untuk update sheet (students, groups, assessments)
  Object.keys(params).forEach(sheetName => {
    let sheet = ss.getSheetByName(sheetName);
    if (!sheet) sheet = ss.insertSheet(sheetName);
    sheet.clear();
    
    const data = params[sheetName];
    if (data.length > 0) {
      const headers = Object.keys(data[0]);
      sheet.appendRow(headers);
      data.forEach(item => {
        sheet.appendRow(headers.map(h => item[h]));
      });
    }
  });
  
  return ContentService.createTextOutput(JSON.stringify({status: "success"}))
    .setMimeType(ContentService.MimeType.JSON);
}
*/
