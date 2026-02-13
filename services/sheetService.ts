
import { Student, Group, Assessment } from '../types';
import { GOOGLE_SHEET_API_URL } from '../constants';

export const syncToSheets = async (data: { students: Student[], groups: Group[], assessments: Assessment[] }) => {
  if (!GOOGLE_SHEET_API_URL) {
    console.warn("URL API Google Sheet belum diisi di constants.tsx");
    return false;
  }

  try {
    const response = await fetch(GOOGLE_SHEET_API_URL, {
      method: 'POST',
      body: JSON.stringify(data),
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
    });
    return true;
  } catch (error) {
    console.error("Gagal sinkronisasi ke Sheets:", error);
    return false;
  }
};

export const fetchFromSheets = async () => {
  if (!GOOGLE_SHEET_API_URL) return null;
  
  try {
    const response = await fetch(GOOGLE_SHEET_API_URL);
    if (!response.ok) throw new Error("Network response was not ok");
    return await response.json();
  } catch (error) {
    console.error("Gagal mengambil data dari Sheets:", error);
    return null;
  }
};
