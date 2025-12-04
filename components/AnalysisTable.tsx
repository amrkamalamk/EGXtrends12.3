import React from 'react';
import { AnalysisData } from '../types';

interface AnalysisTableProps {
  data: AnalysisData[];
}

const AnalysisTable: React.FC<AnalysisTableProps> = ({ data }) => {
  if (!data || data.length === 0) return null;

  const dates = data[0].history.map(h => h.date);

  // Helper to format date MM-DD
  const formatDate = (dateStr: string) => {
    const d = new Date(dateStr);
    return `${d.getMonth() + 1}/${d.getDate()}`;
  };

  // Helper to render index badge (30 or 70)
  const renderIndexBadge = (indexStr?: string) => {
    if (!indexStr) return null;
    const num = indexStr.replace('EGX', '').trim();
    // Only show if it has a number (30 or 70)
    if (!num) return null; 

    return (
        <span 
            className={`ml-2 px-1 rounded-[3px] text-[9px] font-bold border leading-none h-4 flex items-center justify-center min-w-[20px] ${
                num === '30' 
                ? 'bg-blue-900/40 text-blue-300 border-blue-800' 
                : 'bg-emerald-900/40 text-emerald-300 border-emerald-800'
            }`}
            title={`EGX ${num}`}
        >
            {num}
        </span>
    );
  };

  return (
    <div className="w-full h-full overflow-auto border border-slate-700 rounded-xl shadow-xl bg-slate-900">
      <table className="w-full text-xs text-left text-slate-200 border-collapse">
        <thead className="text-xs text-slate-400 uppercase bg-slate-900 sticky top-0 z-20 shadow-lg">
          <tr>
            <th scope="col" className="px-3 py-2 border-b border-r border-slate-700 min-w-[120px] sticky left-0 bg-slate-900 z-30 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.5)]">
              Stock
            </th>
            {dates.map((date, i) => (
              <th key={date} scope="col" className="px-1 py-2 border-b border-slate-700 min-w-[70px] text-center font-medium">
                <div className="text-[9px] text-slate-500 mb-0.5 opacity-75 leading-none">{i === dates.length - 1 ? 'Latest' : ''}</div>
                <span className="text-[10px]">{formatDate(date)}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((row) => (
            <React.Fragment key={row.stock.symbol}>
              {/* Row 1: Price */}
              <tr className="bg-slate-900 hover:bg-slate-800 transition-colors border-t border-slate-700 border-opacity-30 group">
                <td className="px-3 py-1 font-bold text-slate-200 border-r border-slate-700 bg-slate-900 sticky left-0 z-10 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.5)]">
                  <div className="flex flex-col justify-center h-full">
                    <div className="flex items-center">
                        <span className="text-emerald-400 text-xs tracking-tight">{row.stock.symbol}</span>
                        {renderIndexBadge(row.stock.index)}
                    </div>
                    <span className="text-[9px] text-slate-500 font-normal truncate max-w-[100px] leading-tight mt-0.5">{row.stock.name}</span>
                  </div>
                </td>
                {row.history.map((day) => (
                  <td key={`${row.stock.symbol}-${day.date}-price`} className="px-1 py-0.5 text-center font-mono border-r border-slate-700 border-opacity-50 text-[11px]">
                    {day.price !== null ? day.price.toFixed(2) : <span className="text-opacity-40 opacity-40 text-slate-600 text-[9px]">NA</span>}
                  </td>
                ))}
              </tr>
              
              {/* Row 2: % Change */}
              <tr className="bg-slate-900/40 hover:bg-slate-800/60 transition-colors border-b border-slate-700/80">
                <td className="px-3 py-1 text-[9px] text-slate-500 border-r border-slate-700 bg-slate-900 sticky left-0 z-10 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.5)]">
                   Daily %
                </td>
                {row.history.map((day) => {
                  let colorClass = 'text-slate-500'; // Default NA color
                  if (day.changePercent !== null) {
                      colorClass = day.changePercent > 0 ? 'text-emerald-500' : day.changePercent < 0 ? 'text-rose-500' : 'text-slate-500';
                  }
                  
                  return (
                    <td key={`${row.stock.symbol}-${day.date}-pct`} className={`px-1 py-0.5 text-center font-bold font-mono border-r border-slate-700 border-opacity-50 text-[10px] ${colorClass}`}>
                      {day.changePercent !== null ? (
                        <>
                            {day.changePercent > 0 ? '+' : ''}{day.changePercent}%
                        </>
                      ) : <span className="opacity-40 font-normal text-[9px] text-slate-600">NA</span>}
                    </td>
                  );
                })}
              </tr>
            </React.Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default AnalysisTable;