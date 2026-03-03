import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export interface Clue {
  number: number;
  clue: string;
  answer: string;
  row: number;
  col: number;
  length: number;
}

export interface Puzzle {
  grid: (string | null)[][]; // null for black squares
  clues: {
    across: Clue[];
    down: Clue[];
  };
  date: string;
}

export type GermanLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1';

async function retry<T>(fn: () => Promise<T>, retries = 3, delay = 1000): Promise<T> {
  try {
    return await fn();
  } catch (error: any) {
    if (retries > 0 && (error.status === 429 || error.code === 429 || error.message?.includes('quota') || error.message?.includes('Rpc failed'))) {
      await new Promise(resolve => setTimeout(resolve, delay));
      return retry(fn, retries - 1, delay * 2);
    }
    throw error;
  }
}

export async function generateDailyPuzzle(level: GermanLevel = 'A1'): Promise<Puzzle> {
  const levelDescriptions: Record<GermanLevel, string> = {
    'A1': 'beginner (A1 level). Use very basic German words (colors, numbers, family, common objects, basic verbs like sein/haben).',
    'A2': 'elementary (A2 level). Use common German words (hobbies, work, shopping, local geography, simple past tense).',
    'B1': 'intermediate (B1 level). Use words related to family, school, leisure, work, travel, and current events.',
    'B2': 'upper intermediate (B2 level). Use more complex vocabulary (abstract topics, technical discussions, nuanced verbs).',
    'C1': 'advanced (C1 level). Use sophisticated vocabulary (academic, professional, and literary terms, idiomatic expressions).'
  };

  return retry(async () => {
    const response = await ai.models.generateContent({
      // Using gemini-3-flash-preview for better rate limits and faster response
      model: "gemini-3-flash-preview",
      contents: `Generate a 5x5 crossword puzzle for German learners at the ${levelDescriptions[level]} Clues must be simple English words or short phrases, and answers must be their German translations. The grid must be a valid 5x5 crossword grid (some black squares are allowed, but it must be connected). Ensure the German translations are accurate, appropriate for the ${level} level, and fit the grid perfectly. Return the puzzle in a strict JSON format.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            grid: {
              type: Type.ARRAY,
              items: {
                type: Type.ARRAY,
                items: { type: Type.STRING, description: "The correct letter for this cell, or '#' for a black square." },
              },
              description: "A 5x5 array representing the solution grid.",
            },
            clues: {
              type: Type.OBJECT,
              properties: {
                across: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      number: { type: Type.INTEGER },
                      clue: { type: Type.STRING, description: "The English word clue." },
                      answer: { type: Type.STRING, description: "The German translation answer." },
                      row: { type: Type.INTEGER, description: "Starting row (0-4)." },
                      col: { type: Type.INTEGER, description: "Starting column (0-4)." },
                      length: { type: Type.INTEGER },
                    },
                    required: ["number", "clue", "answer", "row", "col", "length"],
                  },
                },
                down: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      number: { type: Type.INTEGER },
                      clue: { type: Type.STRING, description: "The English word clue." },
                      answer: { type: Type.STRING, description: "The German translation answer." },
                      row: { type: Type.INTEGER, description: "Starting row (0-4)." },
                      col: { type: Type.INTEGER, description: "Starting column (0-4)." },
                      length: { type: Type.INTEGER },
                    },
                    required: ["number", "clue", "answer", "row", "col", "length"],
                  },
                },
              },
              required: ["across", "down"],
            },
          },
          required: ["grid", "clues"],
        },
      },
    });

    const puzzleData = JSON.parse(response.text);
    
    // Convert '#' to null for our internal representation
    const processedGrid = puzzleData.grid.map((row: string[]) => 
      row.map((cell: string) => cell === '#' ? null : cell.toUpperCase())
    );

    return {
      grid: processedGrid,
      clues: {
        across: puzzleData.clues.across.map((c: any) => ({ ...c, answer: c.answer.toUpperCase() })),
        down: puzzleData.clues.down.map((c: any) => ({ ...c, answer: c.answer.toUpperCase() })),
      },
      date: new Date().toLocaleDateString(),
    };
  });
}
