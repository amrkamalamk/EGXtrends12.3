export interface Stock {
  symbol: string;
  name: string;
  sector?: string;
  index?: 'EGX 30' | 'EGX 70' | 'EGX'; // Added index identifier
}

export interface OHLCVData {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
  vwap?: number;
  rsi?: number;
  macd?: {
    histogram?: number;
    signal?: number;
    macd?: number;
  };
}

export type TimeFrame = 'D' | 'W' | 'M' | '1' | '5' | '15' | '60' | '240';

export interface DailyStat {
  date: string;
  price: number | null;
  changePercent: number | null;
}

export interface AnalysisData {
  stock: Stock;
  history: DailyStat[];
  isSimulated?: boolean;
  error?: string;
}

// Global Window Extensions
declare global {
  interface Window {
    TradingView: any;
  }
}