import 'dotenv/config';
import express, { Request, Response } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, Type } from '@google/genai';
import { computeCompositePropertyScore, validatePaymentInput } from './src/utils/propertyMath.ts';
import type { AIPropertyReport, ComparisonReport, ListingType, PropertyCategory, RiskLevel } from './src/types/property.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getGenAIClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get('/api/public-config', (_req: Request, res: Response) => {
    const mapsKey = process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || '';
    res.json({
      googleMapsApiKey: mapsKey,
    });
  });

  app.post('/api/analyze-property', async (req: Request, res: Response) => {
    try {
      const {
        propertyTitle,
        address,
        city,
        listingType,
        propertyCategory,
        askingPrice,
        areaSqFt,
        bedrooms,
        bathrooms,
        yearBuilt,
        notes,
      } = req.body || {};

      if (!propertyTitle || !city || !askingPrice || !areaSqFt) {
        res.status(400).json({ error: 'Property title, city, asking price, and area are required.' });
        return;
      }

      const ai = getGenAIClient();
      const normalizedType: ListingType = listingType === 'rent' ? 'rent' : 'sale';
      const normalizedCategory: PropertyCategory = propertyCategory || 'modern';
      const numericPrice = Number(askingPrice);
      const numericArea = Math.max(100, Number(areaSqFt));

      const prompt = `Evaluate this real estate property for a buyer or renter using PropSure AI decision intelligence:
- Title: ${String(propertyTitle).slice(0, 140)}
- Address: ${String(address || 'Not provided').slice(0, 200)}
- City/Region: ${String(city).slice(0, 80)}
- Listing Type: ${normalizedType === 'rent' ? 'Monthly Rental' : 'For Sale'}
- Architectural Category: ${normalizedCategory}
- Asking ${normalizedType === 'rent' ? 'Monthly Rent' : 'Price'} (USD): $${numericPrice}
- Living Area: ${numericArea} sq ft
- Bedrooms: ${Number(bedrooms) || 3}, Bathrooms: ${Number(bathrooms) || 2}
- Year Built: ${Number(yearBuilt) || 2015}
- Additional Context: ${String(notes || 'None provided').slice(0, 500)}

Provide realistic fair market valuation range, location & environmental scoring (0-100), concrete property risks (overpricing, age/structural, climate/flood, zoning/heritage covenants), a tailored legal/compliance document checklist, and rent-vs-buy guidance.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'You are PropSure AI, an explainable, trustworthy real estate decision intelligence engine. Always return balanced, realistic valuations and risk analyses in valid JSON matching the schema. Never exaggerate certainty on legal ownership.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              fairPriceLow: { type: Type.NUMBER },
              fairPriceHigh: { type: Type.NUMBER },
              benchmarkPricePerSqFt: { type: Type.NUMBER },
              priceExplanation: { type: Type.STRING },
              locationScore: { type: Type.INTEGER },
              documentReadinessScore: { type: Type.INTEGER },
              locationBreakdown: {
                type: Type.OBJECT,
                properties: {
                  transitScore: { type: Type.INTEGER },
                  amenitiesScore: { type: Type.INTEGER },
                  environmentScore: { type: Type.INTEGER },
                  safetyScore: { type: Type.INTEGER },
                  neighborhoodSummary: { type: Type.STRING },
                },
                required: ['transitScore', 'amenitiesScore', 'environmentScore', 'safetyScore', 'neighborhoodSummary'],
              },
              riskLevel: { type: Type.STRING, enum: ['low', 'moderate', 'high'] },
              risks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    category: { type: Type.STRING },
                    severity: { type: Type.STRING, enum: ['low', 'moderate', 'high'] },
                    summary: { type: Type.STRING },
                    mitigation: { type: Type.STRING },
                  },
                  required: ['category', 'severity', 'summary', 'mitigation'],
                },
              },
              documentChecklist: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    purpose: { type: Type.STRING },
                    priority: { type: Type.STRING, enum: ['essential', 'recommended'] },
                    status: { type: Type.STRING, enum: ['verify_required', 'standard_check'] },
                  },
                  required: ['name', 'purpose', 'priority', 'status'],
                },
              },
              executiveSummary: { type: Type.STRING },
              rentVsBuyInsight: { type: Type.STRING },
            },
            required: [
              'fairPriceLow',
              'fairPriceHigh',
              'benchmarkPricePerSqFt',
              'priceExplanation',
              'locationScore',
              'documentReadinessScore',
              'locationBreakdown',
              'riskLevel',
              'risks',
              'documentChecklist',
              'executiveSummary',
              'rentVsBuyInsight',
            ],
          },
        },
      });

      const rawText = (response.text || '').trim();
      const parsed = JSON.parse(rawText);

      const fairLow = Math.max(100, Number(parsed.fairPriceLow) || numericPrice * 0.92);
      const fairHigh = Math.max(fairLow, Number(parsed.fairPriceHigh) || numericPrice * 1.04);
      const locationScore = Math.min(100, Math.max(20, Number(parsed.locationScore) || 80));
      const docScore = Math.min(100, Math.max(30, Number(parsed.documentReadinessScore) || 78));
      const riskLevel: RiskLevel =
        parsed.riskLevel === 'high' || parsed.riskLevel === 'moderate' ? parsed.riskLevel : 'low';

      const computed = computeCompositePropertyScore({
        askingPrice: numericPrice,
        fairPriceLow: fairLow,
        fairPriceHigh: fairHigh,
        locationScore,
        riskLevel,
        documentReadinessScore: docScore,
      });

      const report: AIPropertyReport = {
        id: `rep-${crypto.randomUUID().slice(0, 8)}`,
        propertyTitle: String(propertyTitle),
        address: String(address || city),
        city: String(city),
        listingType: normalizedType,
        propertyCategory: normalizedCategory,
        askingPrice: numericPrice,
        areaSqFt: numericArea,
        fairPriceLow: Math.round(fairLow),
        fairPriceHigh: Math.round(fairHigh),
        pricePerSqFt: Math.round(numericPrice / numericArea),
        benchmarkPricePerSqFt: Math.round(Number(parsed.benchmarkPricePerSqFt) || numericPrice / numericArea),
        priceVerdict: computed.priceVerdict,
        priceExplanation: String(parsed.priceExplanation || ''),
        overallScore: computed.overallScore,
        locationScore,
        riskSafetyScore: computed.riskSafetyScore,
        documentReadinessScore: docScore,
        locationBreakdown: parsed.locationBreakdown,
        riskLevel,
        risks: Array.isArray(parsed.risks) ? parsed.risks : [],
        documentChecklist: Array.isArray(parsed.documentChecklist) ? parsed.documentChecklist : [],
        legalDisclaimer:
          'PropSure AI can organize documents, extract details, and flag potential inconsistencies, but legal ownership and compliance require verification by qualified professionals and relevant authorities.',
        executiveSummary: String(parsed.executiveSummary || ''),
        rentVsBuyInsight: String(parsed.rentVsBuyInsight || ''),
        createdAtIso: new Date().toISOString(),
      };

      res.json(report);
    } catch (error) {
      console.error('Property analysis error:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Unable to complete AI property evaluation.',
      });
    }
  });

  app.post('/api/compare-properties', async (req: Request, res: Response) => {
    try {
      const { propertyA, propertyB } = req.body || {};
      if (!propertyA || !propertyB) {
        res.status(400).json({ error: 'Two properties are required for comparison.' });
        return;
      }

      const ai = getGenAIClient();
      const prompt = `Compare these two properties objectively across fair value, location quality, hidden risks, and long-term suitability:
Property A: ${JSON.stringify(propertyA)}
Property B: ${JSON.stringify(propertyB)}`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'You are PropSure AI. Provide a concise, transparent side-by-side property decision comparison.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              winnerTitle: { type: Type.STRING },
              summary: { type: Type.STRING },
              valueComparison: { type: Type.STRING },
              locationComparison: { type: Type.STRING },
              riskComparison: { type: Type.STRING },
              recommendation: { type: Type.STRING },
            },
            required: [
              'winnerTitle',
              'summary',
              'valueComparison',
              'locationComparison',
              'riskComparison',
              'recommendation',
            ],
          },
        },
      });

      const parsed: ComparisonReport = JSON.parse((response.text || '{}').trim());
      res.json(parsed);
    } catch (error) {
      console.error('Comparison error:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Unable to compare properties right now.',
      });
    }
  });

  app.post('/api/assistant', async (req: Request, res: Response) => {
    try {
      const { question, propertyContext } = req.body || {};
      if (!question || String(question).trim().length < 2) {
        res.status(400).json({ error: 'Please enter a question for the PropSure AI Assistant.' });
        return;
      }

      const ai = getGenAIClient();
      const contextText = propertyContext
        ? `Active property context: ${JSON.stringify(propertyContext).slice(0, 2000)}`
        : 'General real estate evaluation inquiry.';

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `${contextText}\n\nUser question: ${String(question).slice(0, 800)}`,
        config: {
          systemInstruction:
            'You are the PropSure AI Property Assistant. Answer questions concisely and practically about fair pricing, hidden costs, location quality, Heritage Living upkeep, and document verification checklists. Always note that qualified professionals must verify legal title.',
        },
      });

      res.json({ answer: (response.text || '').trim() });
    } catch (error) {
      console.error('Assistant error:', error);
      res.status(500).json({
        error: error instanceof Error ? error.message : 'Unable to reach PropSure AI Assistant.',
      });
    }
  });

  app.post('/api/payments/process', (req: Request, res: Response) => {
    try {
      const { propertyId, amount, method, payerName, cardNumber, expiry, cvc, bankReference, upiId } =
        req.body || {};

      if (!propertyId || !Number.isFinite(Number(amount)) || Number(amount) <= 0) {
        res.status(400).json({ error: 'Valid property ID and positive escrow amount are required.' });
        return;
      }

      const validation = validatePaymentInput({
        method,
        payerName,
        cardNumber,
        expiry,
        cvc,
        bankReference,
        upiId,
      });

      if (!validation.valid) {
        res.status(400).json({ error: validation.error || 'Payment details are invalid.' });
        return;
      }

      const token = crypto.randomBytes(5).toString('hex').toUpperCase();
      const paymentReference = `PS-ESC-${token}`;

      res.json({
        success: true,
        paymentReference,
        escrowStatus: 'escrow_held',
        amount: Math.round(Number(amount)),
        method,
        processedAt: new Date().toISOString(),
      });
    } catch (error) {
      console.error('Payment error:', error);
      res.status(500).json({ error: 'Payment authorization failed.' });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  } else {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PropSure AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
