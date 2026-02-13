
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const generateFeedback = async (studentName: string, topic: string, score: number) => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `Berikan umpan balik singkat dan motivasi dalam Bahasa Indonesia untuk siswa bernama ${studentName} yang mendapatkan nilai ${score}/100 pada materi ${topic}. Jika nilai di bawah 70, berikan saran perbaikan. Jika di atas 90, berikan pujian. Max 2 kalimat.`,
    });
    return response.text;
  } catch (error) {
    console.error("AI Feedback error:", error);
    return "Terus semangat belajar!";
  }
};
