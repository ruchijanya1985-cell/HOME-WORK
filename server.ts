import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();

const app = express();
const PORT = 3000;

// Increase request body limit for base64 encoded PDF upload support
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Initialize Google Gen AI client
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

// Secure endpoint to proxy Gemini question generation
app.post('/api/generate-questions', async (req: express.Request, res: express.Response): Promise<any> => {
  try {
    const { pdf, count = 3 } = req.body;

    if (!pdf) {
      return res.status(400).json({ error: 'Missing base64 PDF data in body' });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ 
        error: 'GEMINI_API_KEY environment variable is not configured on the server. Please set it in the Settings secrets.' 
      });
    }

    // Extract the raw base64 data (strip prefix if present)
    const base64Data = pdf.includes('base64,') ? pdf.split('base64,')[1] : pdf;

    // Use Gemini 3.5 Flash to generate homework/practice questions matching style/difficulty
    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: [
        {
          inlineData: {
            mimeType: 'application/pdf',
            data: base64Data
          }
        },
        `Analyze the attached previous year's exam paper or study material PDF.
         Generate exactly ${count} practice questions and exactly ${count} homework questions.
         The generated questions MUST match the style, difficulty, topic spread, and academic tone of the source paper.
         Categorize them correctly. Each question should be clear, detailed, and formatted elegantly.`
      ],
      config: {
        systemInstruction: "You are an elite academic curriculum developer specializing in grade 11-12 high school education. You generate pristine, rigorous practice and homework questions that match the standard and tone of uploaded question papers.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            questions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  question_text: { 
                    type: Type.STRING, 
                    description: "The complete question text, including any sub-parts, options, or context if applicable." 
                  },
                  type: { 
                    type: Type.STRING, 
                    enum: ["practice", "homework"], 
                    description: "Whether this is a practice or homework question." 
                  }
                },
                required: ["question_text", "type"]
              }
            }
          },
          required: ["questions"]
        }
      }
    });

    const resultText = response.text;
    if (!resultText) {
      throw new Error('Received empty text response from Gemini API');
    }

    const questionsData = JSON.parse(resultText);
    return res.status(200).json(questionsData);

  } catch (error: any) {
    console.error('Gemini question generation error:', error);
    return res.status(500).json({ 
      error: 'Failed to generate questions due to server-side error', 
      details: error.message 
    });
  }
});

// Setup dev server or static files depending on the environment
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    // Development Mode: Mount Vite dev server middleware
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
    console.log('Dev server: Vite middleware mounted');
  } else {
    // Production Mode: Serve bundled client files from /dist
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req: express.Request, res: express.Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
    console.log('Production server: Serving static files from', distPath);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EduQuest Server listening at http://0.0.0.0:${PORT}`);
  });
}

startServer();
