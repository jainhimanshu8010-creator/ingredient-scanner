import { useState, useEffect, useRef } from 'react';
import { supabase } from '../lib/supabase';
import { ScanBarcode, Search, Loader2, AlertCircle } from 'lucide-react';

interface ScanSummaryRow {
  barcode: string;
  product_name: string | null;
  found: boolean;
  scan_count: number;
  last_scanned_at: string;
}

type SortMode = 'most' | 'recent';

export function ScanLogAdmin() {
  const [rows, setRows] = useState<ScanSummaryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortMode>('most');
  const [showNotFoundOnly, setShowNotFoundOnly] = useState(false);
  const debounceRef = useRef<number | null>(null);
  const [searchInput, setSearchInput] = useState('');

  useEffect(() => {
    load();
  }, []);

  // debounce search so we do not query on every keystroke
  useEffect(() => {
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    debounceRef.current = window.setTimeout(() => setSearch(searchInput.trim().toLowerCase()), 250);
    return () => {
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
    };
  }, [searchInput]);

  const load = async () => {
    setLoading(true);
    setError(null);
    const { data, error: err } = await supabase.rpc('scan_log_summary');
    if (err) {
      setError('Could not load scanned barcodes. Make sure you are signed in as an admin.');
      setRows([]);
    } else {
      setRows((data as ScanSummaryRow[]) ?? []);
    }
    setLoading(false);
  };

  const filtered = rows
    .filter((r) => (showNotFoundOnly ? !r.found : true))
    .filter((r) =>
      search === '' ||
      r.barcode.toLowerCase().includes(search) ||
      (r.product_name ?? '').toLowerCase().includes(search)
    )
    .sort((a, b) =>
      sortBy === 'most'
        ? b.scan_count - a.scan_count || b.last_scanned_at.localeCompare(a.last_scanned_at)
        : b.last_scanned_at.localeCompare(a.last_scanned_at)
    );

  const notFoundCount = rows.filter((r) => !r.found).length;

  if (loading) {
    return <Loader2 className="animate-spin text-emerald-500 mx-auto mt-10" size={36} />;
  }

  return (
    <div className="w-full max-w-4xl mx-auto space-y-6">
      <div className="bg-gradient-to-b from-slate-800/50 to-slate-900/50 backdrop-blur-xl rounded-2xl border border-slate-700/50 p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-full p-2">
            <ScanBarcode className="w-5 h-5 text-white" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white">Scanned Barcodes</h2>
            <p className="text-slate-400 text-xs">
              {rows.length} unique barcodes • {notFoundCount} not found in the database
            </p>
          </div>
        </div>

        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by barcode or product name"
              className="w-full pl-9 pr-4 py-2.5 bg-slate-700/50 border border-slate-600 rounded-lg text-white text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortMode)}
            className="px-4 py-2.5 bg-slate-700/50 border border-slate-600 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <option value="most">Sort: Most scanned</option>
            <option value="recent">Sort: Recently scanned</option>
          </select>
          <button
            onClick={() => setShowNotFoundOnly((v) => !v)}
            className={`flex items-center justify-center gap-2 text-sm font-semibold px-4 py-2.5 rounded-lg border transition ${
              showNotFoundOnly
                ? 'bg-red-500/20 text-red-200 border-red-500/50'
                : 'bg-slate-700/50 text-slate-300 border-slate-600 hover:border-red-500/50'
            }`}
          >
            <AlertCircle size={16} />
            Not found
          </button>
        </div>
      </div>

      {error && <p className="text-sm text-red-300 text-center">{error}</p>}

      <div className="space-y-3">
        {filtered.length === 0 && !error && (
          <p className="text-center text-slate-400 text-sm py-8">No matching scans.</p>
        )}
        {filtered.map((r) => (
          <div
            key={r.barcode}
            className="bg-slate-800/50 rounded-xl border border-slate-700/50 hover:border-emerald-500/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition"
          >
            <div className="min-w-0">
              <p className="font-semibold text-white text-sm truncate">
                {r.product_name ?? 'Unknown product'}
              </p>
              <p className="text-xs text-slate-400 font-mono">{r.barcode}</p>
              <p className="text-xs text-slate-500 mt-0.5">
                Last scanned: {new Date(r.last_scanned_at).toLocaleString()}
              </p>
            </div>
            <div className="flex items-center gap-3 flex-shrink-0">
              <span className="text-sm font-bold text-emerald-300">
                {r.scan_count} {r.scan_count === 1 ? 'scan' : 'scans'}
              </span>
              <span
                className={`text-xs font-semibold px-3 py-1.5 rounded-full border ${
                  r.found
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                    : 'bg-red-500/20 text-red-300 border-red-500/40'
                }`}
              >
                {r.found ? 'Found' : 'Not found'}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
