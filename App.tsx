import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Stock, TimeFrame, AnalysisData } from './types';
import { cleanSymbol, EGX30_FALLBACK, EGX70_FALLBACK, fetchStockAnalysis, onApiUsageUpdate, DAILY_QUOTA, clearCache, getStockIndex } from './services/geminiService';
import TradingViewWidget from './components/TradingViewWidget';
import AnalysisTable from './components/AnalysisTable';
import { BarChart2, Search, ArrowLeft, Play, RefreshCw, AlertTriangle, FileText, Table, Activity, Zap, Key, Trash2 } from 'lucide-react';

const App: React.FC = () => {
  // Mode: 'input' or 'dashboard'
  const [isDashboardActive, setIsDashboardActive] = useState(false);
  // View: 'charts' or 'table'
  const [viewMode, setViewMode] = useState<'charts' | 'table'>('charts');
  
  // Data State
  const [inputData, setInputData] = useState('');
  const [stocks, setStocks] = useState<Stock[]>([]);
  const [timeFrame, setTimeFrame] = useState<TimeFrame>('D');
  const [searchTerm, setSearchTerm] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  // Analysis Data
  const [analysisData, setAnalysisData] = useState<AnalysisData[]>([]);
  const [isAnalysisLoading, setIsAnalysisLoading] = useState(false);
  const [analysisRefreshKey, setAnalysisRefreshKey] = useState(0);

  // Use refs to track active state to avoid race conditions in loops
  const stocksRef = useRef<Stock[]>([]);

  // API Quota State
  const [apiUsage, setApiUsage] = useState(0);

  useEffect(() => {
    // Subscribe to API usage updates
    const unsubscribe = onApiUsageUpdate((count) => {
        setApiUsage(count);
    });
    return unsubscribe;
  }, []);

  // Update refs when stocks change
  useEffect(() => {
      stocksRef.current = stocks;
  }, [stocks]);

  // Sequential Loader Function
  const processAnalysisQueue = async () => {
      if (stocksRef.current.length === 0) return;

      setIsAnalysisLoading(true);
      setAnalysisData([]); // Clear previous data

      // Sort alphabetically first
      const sortedStocks = [...stocksRef.current].sort((a, b) => a.symbol.localeCompare(b.symbol));

      // Loop through one by one
      for (const stock of sortedStocks) {
          // Check if we switched view mode mid-process (optional optimization)
          // For now, we continue fetching to populate the table.
          
          const result = await fetchStockAnalysis(stock);
          
          setAnalysisData(prev => {
              // Avoid duplicates if weird race condition happens
              if (prev.find(p => p.stock.symbol === result.stock.symbol)) return prev;
              return [...prev, result];
          });

          // Small delay to be nice to rate limits, even with single calls
          await new Promise(r => setTimeout(r, 500));
      }
      setIsAnalysisLoading(false);
  };

  // Trigger analysis load when switching to table or requesting refresh
  useEffect(() => {
    if (viewMode === 'table') {
        processAnalysisQueue();
    }
  }, [viewMode, analysisRefreshKey]);

  const handleScan = () => {
    if (!inputData.trim()) return;

    // Split by semicolon, clean, and map
    const rawSymbols = inputData.split(';').map(s => s.trim()).filter(s => s.length > 0);
    
    // Use a Set to remove duplicates immediately
    const uniqueSymbols = new Set<string>();
    
    const parsedStocks: Stock[] = [];

    // Combined lookup list
    const fallbackLookup = [...EGX30_FALLBACK, ...EGX70_FALLBACK];

    rawSymbols.forEach(raw => {
        const symbol = cleanSymbol(raw);
        if (symbol && !uniqueSymbols.has(symbol)) {
            uniqueSymbols.add(symbol);
            
            // Try to find metadata from fallback list
            const meta = fallbackLookup.find(s => s.symbol === symbol);
            
            parsedStocks.push({
                symbol: symbol,
                name: meta ? meta.name : `${symbol} Stock`,
                sector: meta ? meta.sector : 'General',
                index: getStockIndex(symbol)
            });
        }
    });

    // Limit to 40 max
    const finalStocks = parsedStocks.slice(0, 40);

    setStocks(finalStocks);
    setIsDashboardActive(true);
  };

  const handleReset = () => {
    setIsDashboardActive(false);
    setStocks([]);
    setInputData('');
    setAnalysisData([]);
  };

  const handleClearCache = () => {
      clearCache();
      setAnalysisData([]);
      if (viewMode === 'table') {
          handleRefreshAnalysis();
      } else {
          handleRefreshCharts();
      }
  };

  const handleRefreshCharts = () => {
    setRefreshKey(prev => prev + 1);
  };

  const handleRefreshAnalysis = () => {
    setAnalysisRefreshKey(prev => prev + 1);
  };
  
  const handleConnectKey = async () => {
    const aistudio = (window as any).aistudio;
    if (aistudio && aistudio.openSelectKey) {
        try {
            await aistudio.openSelectKey();
            // Trigger a refresh after key selection
            handleRefreshAnalysis();
        } catch (e) {
            console.error("Failed to select key", e);
        }
    }
  };

  const filteredStocks = useMemo(() => {
    return stocks.filter(s => 
        s.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
        s.symbol.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [stocks, searchTerm]);

  // Check if data is simulated (fallback)
  const isSimulatedData = analysisData.length > 0 && analysisData.some(d => d.isSimulated);
  // Get first error if any
  const simulationError = analysisData.find(d => d.error)?.error;

  const TimeFrameButton = ({ tf, label }: { tf: TimeFrame, label: string }) => (
    <button
      onClick={() => setTimeFrame(tf)}
      className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all border ${
        timeFrame === tf 
          ? 'bg-blue-600 text-white border-blue-500 shadow-md shadow-blue-900/20' 
          : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700 hover:text-white'
      }`}
    >
      {label}
    </button>
  );

  // --- VIEW: INPUT MODE ---
  if (!isDashboardActive) {
    return (
        <div className="min-h-screen bg-slate-950 text-slate-200 flex flex-col items-center justify-center p-4 font-sans relative overflow-hidden">
            {/* Background elements */}
            <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none z-0">
                <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-blue-600/10 blur-[100px]"></div>
                <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] rounded-full bg-emerald-600/10 blur-[100px]"></div>
            </div>

            <div className="max-w-2xl w-full bg-slate-900 bg-opacity-80 border border-slate-700 rounded-2xl shadow-2xl p-8 z-10 backdrop-blur-xl">
                <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-3">
                        <div className="bg-blue-600 p-3 rounded-xl shadow-lg shadow-blue-500/20">
                            <BarChart2 className="w-8 h-8 text-white" />
                        </div>
                        <div>
                            <h1 className="text-3xl font-bold tracking-tight">EGX-<span className="text-blue-500">Trends</span></h1>
                            <p className="text-slate-400">Professional Market Scanner</p>
                        </div>
                    </div>
                </div>

                <div className="mb-6">
                    <label className="block text-sm font-medium text-slate-400 mb-2 flex items-center gap-2">
                        <FileText className="w-4 h-4 text-emerald-500" />
                        Paste Stock List (Semicolon Separated)
                    </label>
                    <textarea
                        value={inputData}
                        onChange={(e) => setInputData(e.target.value)}
                        placeholder="ABUK.CA; ADIB.CA; AMOC.CA; COMI.CA; ..."
                        className="w-full h-64 bg-slate-800 border border-slate-700 rounded-xl p-4 text-slate-200 font-mono text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all resize-none shadow-inner"
                    />
                    <p className="mt-2 text-xs text-slate-400 opacity-70">
                        Format: <span className="font-mono opacity-100">SYMBOL; SYMBOL; ...</span> (Max 40 stocks). Suffixes like .CA are handled automatically.
                    </p>
                </div>

                <button
                    onClick={handleScan}
                    disabled={!inputData.trim()}
                    className={`w-full py-4 rounded-xl font-bold text-lg flex items-center justify-center gap-2 transition-all transform active:scale-[0.99] ${
                        inputData.trim() 
                        ? 'bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-500/25' 
                        : 'bg-slate-800 text-slate-500 border-slate-700 opacity-50 cursor-not-allowed'
                    }`}
                >
                    <Play className="w-5 h-5 fill-current" />
                    Scan Market
                </button>
            </div>
            
            <p className="mt-8 text-slate-400 text-sm opacity-60">Powered by TradingView Charts & Gemini AI</p>
        </div>
    );
  }

  // --- VIEW: DASHBOARD MODE ---
  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 flex flex-col font-sans">
      
      {/* Header */}
      <header className="bg-slate-900 border-b border-slate-700 sticky top-0 z-50 shadow-lg backdrop-blur-sm bg-opacity-95">
        <div className="max-w-[1920px] mx-auto px-4 h-16 flex items-center justify-between gap-4">
            {/* Title & Brand */}
            <div className="flex items-center gap-3">
                <div className="bg-blue-600 p-2 rounded-lg shadow-blue-500/20 shadow-lg hidden sm:block">
                    <BarChart2 className="w-5 h-5 text-white" />
                </div>
                <div className="hidden sm:block">
                    <h1 className="text-lg font-bold tracking-tight leading-tight whitespace-nowrap">EGX-<span className="text-blue-500">Trends</span></h1>
                </div>
            </div>

            {/* View Tabs (Charts vs Analysis) */}
            <div className="bg-slate-800 p-1 rounded-lg border border-slate-700 flex flex-row items-center gap-1">
                <button 
                  onClick={() => setViewMode('charts')}
                  className={`px-4 py-1.5 text-xs font-bold rounded-md flex items-center gap-2 transition-all ${
                    viewMode === 'charts' ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                   <Activity className="w-3.5 h-3.5" />
                   Charts
                </button>
                <button 
                  onClick={() => setViewMode('table')}
                  className={`px-4 py-1.5 text-xs font-bold rounded-md flex items-center gap-2 transition-all ${
                    viewMode === 'table' ? 'bg-blue-600 text-white shadow' : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                   <Table className="w-3.5 h-3.5" />
                   Analysis
                </button>
            </div>

            {/* Controls */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
               {/* Global Controls */}
               <div 
                 className={`hidden md:flex items-center gap-1 text-[10px] px-3 py-1.5 rounded-lg border font-mono ${
                    apiUsage > DAILY_QUOTA * 0.9 ? 'bg-rose-900/30 text-rose-500 border-rose-800' : 
                    apiUsage > DAILY_QUOTA * 0.5 ? 'bg-amber-900/30 text-amber-500 border-amber-800' : 
                    'bg-slate-800 text-slate-400 border-slate-700'
                 }`}
                 title="API Calls vs Daily Quota (1500). Max 15 requests/min."
               >
                 <Zap className="w-3 h-3" />
                 <span>{apiUsage}</span>
                 <span className="opacity-50">/</span>
                 <span>{DAILY_QUOTA}</span>
               </div>
               
               <button
                  onClick={handleClearCache}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold transition-all mr-2 flex items-center gap-2 whitespace-nowrap border bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700 hover:text-white"
                  title="Clear API Cache"
               >
                  <Trash2 className="w-3 h-3" />
               </button>

               <button
                  onClick={handleReset}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold transition-all mr-2 flex items-center gap-2 whitespace-nowrap border bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700 hover:text-white"
                  title="New Stock Scan"
               >
                  <ArrowLeft className="w-3 h-3" />
                  New Scan
               </button>

               {/* CHART VIEW SPECIFIC CONTROLS */}
               {viewMode === 'charts' && (
                 <>
                   <div className="flex-1 max-w-xs relative hidden lg:block mr-2">
                      <Search className="absolute left-3 top-2 w-3.5 h-3.5 text-slate-400" />
                      <input 
                          type="text" 
                          placeholder="Filter..." 
                          className="w-full bg-slate-800 border border-slate-700 rounded-lg pl-9 pr-4 py-1.5 text-xs focus:outline-none focus:border-blue-500 transition-colors text-slate-200 placeholder-slate-500"
                          value={searchTerm}
                          onChange={(e) => setSearchTerm(e.target.value)}
                      />
                  </div>

                   <button
                      onClick={handleRefreshCharts}
                      className="px-3 py-1.5 bg-emerald-900/30 border border-emerald-800 rounded-lg text-emerald-400 text-xs font-bold hover:bg-emerald-800 hover:text-emerald-100 transition-all mr-2 flex items-center gap-2"
                      title="Force Refresh Charts"
                   >
                      <RefreshCw className="w-3 h-3" />
                      Refresh
                   </button>

                   <div className="flex items-center gap-1 bg-slate-800 bg-opacity-50 p-1 rounded-lg">
                      <TimeFrameButton tf="1" label="1m" />
                      <TimeFrameButton tf="5" label="5m" />
                      <TimeFrameButton tf="15" label="15m" />
                      <TimeFrameButton tf="60" label="1H" />
                      <TimeFrameButton tf="240" label="4H" />
                   </div>
                   <div className="w-px h-6 bg-slate-700 mx-1 hidden sm:block opacity-50"></div>
                   <div className="flex items-center gap-1 bg-slate-800 bg-opacity-50 p-1 rounded-lg">
                      <TimeFrameButton tf="D" label="D" />
                      <TimeFrameButton tf="W" label="W" />
                      <TimeFrameButton tf="M" label="M" />
                   </div>
                 </>
               )}

               {/* TABLE VIEW SPECIFIC CONTROLS */}
               {viewMode === 'table' && (
                 <div className="flex items-center gap-2">
                     <button 
                        onClick={handleRefreshAnalysis}
                        className="px-3 py-1.5 border rounded-lg text-xs font-bold transition-all flex items-center gap-2 bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700 hover:text-white"
                     >
                        <RefreshCw className="w-3 h-3" />
                        Refresh
                     </button>
                 </div>
               )}
            </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 p-2 md:p-4 max-w-[1920px] mx-auto w-full overflow-hidden flex flex-col">
        
        {viewMode === 'charts' ? (
            /* --- CHART GRID --- */
            filteredStocks.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-64 gap-4">
                    <AlertTriangle className="w-8 h-8 text-slate-400" />
                    <p className="text-slate-400 text-sm">No stocks found in filter.</p>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 2xl:grid-cols-4 gap-3 md:gap-4">
                    {filteredStocks.map((stock) => (
                        <div key={stock.symbol} className="bg-slate-900 border border-slate-700 rounded-xl overflow-hidden shadow-xl flex flex-col h-[400px] md:h-[450px]">
                            
                            {/* Card Header */}
                            <div className="px-3 py-2 border-b border-slate-700 bg-slate-900 flex justify-between items-center h-12">
                                <div className="flex items-center gap-2">
                                    <div className="w-7 h-7 rounded-full bg-slate-800 flex items-center justify-center text-[10px] font-bold text-slate-200 border border-slate-700">
                                        {stock.symbol.substring(0, 2)}
                                    </div>
                                    <div>
                                        <div className="font-bold text-slate-200 text-sm leading-none">{stock.symbol}</div>
                                        <div className="text-[10px] text-slate-400 truncate w-24 leading-tight opacity-75">{stock.name}</div>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-600">
                                        {stock.index || stock.sector || 'EGX'}
                                    </span>
                                    {['1', '5', '15', '60', '240'].includes(timeFrame) && (
                                      <div className="flex items-center gap-1">
                                        <span className="relative flex h-2 w-2">
                                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                                          <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
                                        </span>
                                      </div>
                                    )}
                                </div>
                            </div>

                            {/* Chart Area */}
                            <div className="flex-1 relative bg-slate-900">
                               <TradingViewWidget 
                                    key={`${stock.symbol}-${refreshKey}`} 
                                    symbol={stock.symbol} 
                                    timeFrame={timeFrame} 
                                />
                            </div>
                        </div>
                    ))}
                </div>
            )
        ) : (
            /* --- ANALYSIS TABLE --- */
            <div className="flex-1 flex flex-col">
                <div className="flex-1 overflow-hidden relative flex flex-col">
                     {isSimulatedData && (
                        <div className="bg-amber-900/50 border-b border-amber-800 px-4 py-3 text-center text-xs text-amber-200 flex flex-col md:flex-row items-center justify-center gap-3">
                            <div className="flex items-center gap-2">
                                <AlertTriangle className="w-4 h-4" />
                                <span>
                                    Live API connection unavailable ({simulationError || "Unknown Error"}). 
                                    Showing NA for missing data.
                                </span>
                            </div>
                            {(window as any).aistudio ? (
                                <button 
                                    onClick={handleConnectKey}
                                    className="px-3 py-1.5 bg-amber-700 hover:bg-amber-600 text-white rounded-lg flex items-center gap-2 font-bold transition-all shadow-sm"
                                >
                                    <Key className="w-3 h-3" />
                                    Connect API Key
                                </button>
                            ) : (
                                <span className="font-mono bg-amber-950/50 px-2 py-1 rounded text-[10px] text-amber-300 border border-amber-800">
                                    Set VITE_API_KEY env var in deployment
                                </span>
                            )}
                        </div>
                     )}
                     
                     {analysisData.length === 0 && isAnalysisLoading ? (
                         <div className="flex flex-col items-center justify-center h-64 gap-4">
                            <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                            <p className="text-slate-400 text-sm animate-pulse">Starting Market Analysis...</p>
                         </div>
                     ) : (
                        <>
                            <AnalysisTable data={analysisData} />
                            {isAnalysisLoading && (
                                <div className="absolute bottom-4 right-4 bg-slate-800 border border-slate-700 px-4 py-2 rounded-lg shadow-lg flex items-center gap-3 z-50">
                                    <div className="w-4 h-4 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin"></div>
                                    <span className="text-xs text-slate-200">Processing stock {analysisData.length + 1}...</span>
                                </div>
                            )}
                        </>
                     )}
                </div>
                <div className="mt-2 text-center text-[10px] text-slate-500">
                    * Analysis data is retrieved via AI search based on your scanned list. Charts are Real-Time from TradingView. For official financial decisions, consult your broker.
                </div>
            </div>
        )}
      </main>
    </div>
  );
};

export default App;