import { GoogleGenAI } from "@google/genai";
import { Stock, AnalysisData, DailyStat } from "../types";

// --- API USAGE TRACKING ---
let apiCallCount = 0;
export const DAILY_QUOTA = 1500; // Gemini 1.5 Flash Free Tier Daily Limit

type Listener = (count: number) => void;
const listeners: Listener[] = [];

export const onApiUsageUpdate = (fn: Listener) => {
    listeners.push(fn);
    fn(apiCallCount); // Send current immediately
    return () => {
        const idx = listeners.indexOf(fn);
        if (idx !== -1) listeners.splice(idx, 1);
    };
};

const trackCall = () => {
    apiCallCount++;
    listeners.forEach(fn => fn(apiCallCount));
};
// --------------------------

// Cache to prevent re-fetching the list constantly during a session
let cachedStockList: Stock[] | null = null;

export const clearCache = () => {
    cachedStockList = null;
    console.log("Stock cache cleared.");
};

// Accurate TradingView Tickers for EGX 30
export const EGX30_FALLBACK: Stock[] = [
  { symbol: "COMI", name: "CIB Bank", sector: "Banking" },
  { symbol: "EAST", name: "Eastern Company", sector: "Tobacco" },
  { symbol: "EFID", name: "Edita Food", sector: "Food" },
  { symbol: "HRHO", name: "EFG Hermes", sector: "Financial" },
  { symbol: "TMGH", name: "Talaat Moustafa", sector: "Real Estate" },
  { symbol: "SWDY", name: "Elsewedy Electric", sector: "Industrial" },
  { symbol: "ETEL", name: "Telecom Egypt", sector: "Telecom" },
  { symbol: "ESRS", name: "Ezz Steel", sector: "Resources" },
  { symbol: "FWRY", name: "Fawry", sector: "Tech" },
  { symbol: "ORAS", name: "Orascom Const", sector: "Construction" },
  { symbol: "HDBK", name: "HDBank", sector: "Banking" },
  { symbol: "EKHO", name: "Egypt Kuwait", sector: "Financial" },
  { symbol: "AMOC", name: "AMOC", sector: "Energy" },
  { symbol: "ABUK", name: "Abu Qir", sector: "Chemicals" },
  { symbol: "SKPC", name: "Sidi Kerir", sector: "Chemicals" },
  { symbol: "ISPH", name: "Ibnsina Pharma", sector: "Pharma" },
  { symbol: "CICH", name: "CI Capital", sector: "Financial" },
  { symbol: "MFPC", name: "MOPCO", sector: "Chemicals" },
  { symbol: "ORWE", name: "Oriental Weavers", sector: "Textiles" },
  { symbol: "HELI", name: "Heliopolis", sector: "Real Estate" },
  { symbol: "PHDC", name: "Palm Hills", sector: "Real Estate" },
  { symbol: "ADIB", name: "Abu Dhabi Islamic", sector: "Banking" },
  { symbol: "CIEB", name: "Credit Agricole", sector: "Banking" },
  { symbol: "JUFO", name: "Juhayna", sector: "Food" },
  { symbol: "EFIH", name: "e-finance", sector: "Tech" },
  { symbol: "DOMT", name: "Domty", sector: "Food" },
  { symbol: "ORHD", name: "Orascom Dev", sector: "Real Estate" },
  { symbol: "AUTO", name: "GB Corp", sector: "Auto" },
  { symbol: "CLHO", name: "Cleopatra Hosp", sector: "Healthcare" },
  { symbol: "ZMID", name: "Zahraa Maadi", sector: "Real Estate" }
];

export const EGX70_FALLBACK: Stock[] = [
    { symbol: "MOIL", name: "Maridive", sector: "Energy" },
    { symbol: "DSCW", name: "Dice Sport", sector: "Textiles" },
    { symbol: "ASCM", name: "ASEC Mining", sector: "Resources" },
    { symbol: "BINV", name: "B Investments", sector: "Financial" },
    { symbol: "CSAG", name: "Canal Shipping", sector: "Shipping" },
    { symbol: "EGTS", name: "Egyptian Resorts", sector: "Tourism" },
    { symbol: "UEGC", name: "Upper Egypt", sector: "Construction" },
    { symbol: "AJWA", name: "Ajwa", sector: "Food" },
    { symbol: "ARAB", name: "Arab Developers", sector: "Real Estate" },
    { symbol: "BTFH", name: "Belton", sector: "Financial" },
    { symbol: "CCAP", name: "Citadel Capital", sector: "Financial" },
    { symbol: "DAPH", name: "Delta Pharma", sector: "Pharma" },
    { symbol: "EGAL", name: "Egypt Aluminum", sector: "Resources" },
    { symbol: "ELSH", name: "Al Shams", sector: "Real Estate" },
    { symbol: "GTHE", name: "Global Telecom", sector: "Telecom" },
    { symbol: "UNIT", name: "United Housing", sector: "Real Estate" },
    { symbol: "RACC", name: "Raya", sector: "Tech" },
    { symbol: "MPRC", name: "Media Prod", sector: "Media" },
    { symbol: "ACAMD", name: "Arab Co", sector: "Health" },
    { symbol: "ODOD", name: "Odin", sector: "Financial" }
];

// Map common aliases or names to the correct TradingView Ticker
const TICKER_MAP: Record<string, string> = {
  "CIB": "COMI",
  "COMMERCIAL INTERNATIONAL BANK": "COMI",
  "EFG": "HRHO",
  "HERMES": "HRHO",
  "EFG HERMES": "HRHO",
  "EASTERN": "EAST",
  "TALAAT": "TMGH",
  "ELSEWEDY": "SWDY",
  "TELECOM": "ETEL",
  "EZZ": "ESRS",
  "ABUQIR": "ABUK",
  "MOPCO": "MFPC",
  "CIEB": "CIEB",
  "QNB": "QNBA",
  "ACGC": "ACGC",
  "EGAL": "EGAL",
  "CITADEL": "CCAP",
  "BELTON": "BTFH"
};

export const cleanSymbol = (rawSymbol: string): string => {
  // Remove .CA suffix first to avoid confusion
  let s = rawSymbol.toUpperCase().trim();
  if (s.endsWith('.CA')) {
    s = s.substring(0, s.length - 3);
  }
  
  // Clean special chars
  const upper = s.replace(/[^A-Z0-9]/g, '');
  
  // Check mapping
  if (TICKER_MAP[upper]) return TICKER_MAP[upper];
  
  return upper;
};

// Helper to determine Index based on known lists
export const getStockIndex = (symbol: string): 'EGX 30' | 'EGX 70' | 'EGX' => {
    if (EGX30_FALLBACK.some(s => s.symbol === symbol)) return 'EGX 30';
    if (EGX70_FALLBACK.some(s => s.symbol === symbol)) return 'EGX 70';
    return 'EGX';
};

// Helper to get key safely in both Node-like and Vite-like environments
const getApiKey = () => {
  let key = '';
  
  // Safe check for process.env (Node/Webpack)
  if (typeof process !== 'undefined' && process.env && process.env.API_KEY) {
    key = process.env.API_KEY;
  }
  
  // Safe check for import.meta.env (Vite)
  if (!key && (import.meta as any).env && (import.meta as any).env.VITE_API_KEY) {
    key = (import.meta as any).env.VITE_API_KEY;
  }

  if (!key) {
    console.warn("No API KEY found in process.env.API_KEY or VITE_API_KEY");
  }
  return key;
};

// Helper to normalize date strings to YYYY-MM-DD (with leading zeros)
// Strictly handles strings to avoid Timezone shifts (e.g., UTC midnight becoming previous day)
const normalizeDate = (dateStr: string): string => {
    // Check if it's already a date-like string we can split
    if (typeof dateStr === 'string') {
        // Handle "2024-5-1" or "2024/05/01" manually to preserve local intent
        const parts = dateStr.split(/[-/]/);
        if (parts.length === 3) {
             const y = parts[0];
             // Ensure year is first
             if (y.length === 4) {
                 const m = parts[1].padStart(2, '0');
                 const d = parts[2].padStart(2, '0');
                 return `${y}-${m}-${d}`;
             }
        }
    }

    // Fallback for full ISO strings or dates with time
    try {
        const d = new Date(dateStr);
        if (isNaN(d.getTime())) return dateStr; // fallback if invalid
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    } catch (e) {
        return dateStr;
    }
};

interface HistoryEntry {
    date: string;
    close: number;
}

interface StockHistory {
    symbol: string;
    data: HistoryEntry[];
}

/**
 * Fetches analysis for a SINGLE stock.
 * This allows the UI to iterate one-by-one (Sequential Loading).
 */
export const fetchStockAnalysis = async (stock: Stock): Promise<AnalysisData> => {
    
    // 1. Generate expected dates (last 15 days excluding weekends)
    const targetDates: string[] = [];
    const currentDate = new Date();
    // Start from T-1
    currentDate.setDate(currentDate.getDate() - 1);
    
    let daysFound = 0;
    while (daysFound < 16) { 
        const day = currentDate.getDay();
        // 5 = Friday, 6 = Saturday (Egypt Weekend)
        if (day !== 5 && day !== 6) { 
            // FIX: Manually construct YYYY-MM-DD from local time components.
            // Using .toISOString() converts to UTC, which can shift the date back one day 
            // if executed in Cairo (GMT+2/3) depending on the time of day.
            const y = currentDate.getFullYear();
            const m = String(currentDate.getMonth() + 1).padStart(2, '0');
            const d = String(currentDate.getDate()).padStart(2, '0');
            const dateStr = `${y}-${m}-${d}`;

            targetDates.push(dateStr);
            daysFound++;
        }
        currentDate.setDate(currentDate.getDate() - 1);
    }
    
    const displayDates = targetDates.slice(0, 15);

    try {
        const apiKey = getApiKey();
        if (!apiKey) throw new Error("Missing API Key");

        const ai = new GoogleGenAI({ apiKey });

        const symbol = `EGX:${stock.symbol}`;
        const prompt = `
        Find the historical DAILY CLOSING PRICES for the last 20 COMPLETED trading sessions for the EGX stock: ${symbol}.
        Do not include "Today".
        Source from TradingView or Investing.com.
        
        Return a JSON object containing an array:
        {
          "symbol": "${stock.symbol}",
          "data": [
             { "date": "YYYY-MM-DD", "close": 12.50 },
             ...
          ]
        }
        Ensure "close" is a number. Sort descending.
        Ensure dates are in YYYY-MM-DD format (e.g. 2024-05-01).
        IMPORTANT: Return ONLY valid JSON.
        `;

        trackCall(); 
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
            config: {
                tools: [{ googleSearch: {} }]
            }
        });
        
        let text = response.text || '';
        const jsonMatch = text.match(/\{.*\}/s);
        let fetchedHistory: HistoryEntry[] = [];

        if (jsonMatch) {
            try {
                const parsed = JSON.parse(jsonMatch[0]);
                if (Array.isArray(parsed.data)) {
                    fetchedHistory = parsed.data
                        .filter((d: any) => d.close && !isNaN(d.close))
                        .map((d: any) => ({
                            ...d,
                            date: normalizeDate(d.date) // Normalize input from AI
                        }))
                        .sort((a: any, b: any) => new Date(b.date).getTime() - new Date(a.date).getTime());
                }
            } catch (e) {
                console.error("JSON Parse Error", e);
            }
        }

        // Assemble Data
        const resultHistory: DailyStat[] = [];
        const datePriceMap: Record<string, number> = {};
        fetchedHistory.forEach(h => {
            datePriceMap[h.date] = h.close;
        });

        for (let i = 0; i < displayDates.length; i++) {
            const todayDate = displayDates[i];
            const prevDate = targetDates[i + 1]; 
            
            let priceToday: number | null = datePriceMap[todayDate];
            if (priceToday === undefined) priceToday = null;

            // Fallback: If map lookup failed due to subtle string diffs, check fetched history linearly
            if (priceToday === null) {
                const found = fetchedHistory.find(h => h.date === todayDate);
                if (found) priceToday = found.close;
            }

            let priceYesterday: number | null = datePriceMap[prevDate];
             // Fallback for yesterday
            if (priceYesterday === undefined || priceYesterday === null) {
                 const foundY = fetchedHistory.find(h => h.date === prevDate);
                 if (foundY) priceYesterday = foundY.close;
            }
            
            let changeVal: number | null = null;
            
            if (priceToday !== null && priceYesterday !== null && priceYesterday !== undefined) {
                changeVal = ((priceToday - priceYesterday) / priceYesterday) * 100;
            }

            resultHistory.push({
                date: todayDate,
                price: priceToday !== null ? parseFloat(priceToday.toFixed(2)) : null,
                changePercent: changeVal !== null ? parseFloat(changeVal.toFixed(2)) : null
            });
        }

        return {
            stock: { ...stock, index: getStockIndex(stock.symbol) },
            history: resultHistory,
            isSimulated: false
        };

    } catch (error: any) {
        console.error(`Error fetching analysis for ${stock.symbol}:`, error);
        
        let errorMessage = "Connection Error";
        if (error.message && error.message.includes("429")) {
             errorMessage = "Rate Limit Exceeded"; 
        } else if (error.message && error.message.includes("API Key")) {
             errorMessage = "Missing API Key";
        }

        return { 
            stock: { ...stock, index: getStockIndex(stock.symbol) },
            isSimulated: true,
            error: errorMessage,
            history: displayDates.map(d => ({
                date: d,
                price: null,
                changePercent: null
            }))
        };
    }
};