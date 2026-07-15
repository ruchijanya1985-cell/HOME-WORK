import { GoogleGenAI, Type } from '@google/genai';

// Initialize the Google Gen AI SDK
// The API key is securely accessed from environment variables on the server
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

/**
 * Vercel Serverless Function to securely generate homework and practice questions
 * from a base64 encoded PDF using Gemini 3.5 Flash.
 */
export default async function handler(req, res) {
  // Handle CORS (Cross-Origin Resource Sharing)
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version'
  );

  // Return ok for preflight options requests
  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed. Use POST.' });
  }

  try {
    const { pdf, count = 3 } = req.body;

    if (!pdf) {
      return res.status(400).json({ error: 'Missing base64 PDF data in "pdf" parameter.' });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ 
        error: 'GEMINI_API_KEY environment variable is not configured on the server. Please add it to your secrets.' 
      });
    }

    // Clean base64 string if it contains the data URI prefix (e.g., "data:application/pdf;base64,...")
    const base64Data = pdf.includes('base64,') ? pdf.split('base64,')[1] : pdf;

    // Call Gemini API using modern @google/genai SDK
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
                    description: "Use 'practice' for questions meant for student self-study, and 'homework' for questions that must be submitted." 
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
      throw new Error('Received an empty text response from the Gemini model.');
    }

    // Parse the structured JSON response
    const questionsData = JSON.parse(resultText);

    // Return the response array
    return res.status(200).json(questionsData);

  } catch (error) {
    console.error('Gemini question generation error:', error);
    return res.status(500).json({ 
      error: 'Failed to generate questions due to an internal server error', 
      details: error.message 
    });
  }
}
