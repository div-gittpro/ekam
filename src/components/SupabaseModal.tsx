import React, { useState } from 'react';
import { 
  Database, 
  Check, 
  Copy, 
  ExternalLink, 
  AlertCircle, 
  CheckCircle2, 
  X, 
  UploadCloud, 
  RefreshCw, 
  Key, 
  Globe, 
  Code2, 
  Sparkles 
} from 'lucide-react';
import { 
  getStoredSupabaseConfig, 
  saveStoredSupabaseConfig, 
  testSupabaseConnection, 
  seedCatalogToSupabase, 
  SUPABASE_SQL_SCHEMA,
  SupabaseConfig 
} from '../lib/supabase';
import { Product, CustomerReview } from '../types';

interface SupabaseModalProps {
  isOpen: boolean;
  onClose: () => void;
  products: Product[];
  reviews: CustomerReview[];
  onDataRefreshNeeded: () => void;
}

export const SupabaseModal: React.FC<SupabaseModalProps> = ({
  isOpen,
  onClose,
  products,
  reviews,
  onDataRefreshNeeded,
}) => {
  const [config, setConfig] = useState<SupabaseConfig>(getStoredSupabaseConfig);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [isSeeding, setIsSeeding] = useState(false);
  const [seedResult, setSeedResult] = useState<{ success: boolean; message: string } | null>(null);
  const [activeTab, setActiveTab] = useState<'config' | 'sql'>('config');
  const [copiedSql, setCopiedSql] = useState(false);

  if (!isOpen) return null;

  const handleSaveAndTest = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsTesting(true);
    setTestResult(null);

    // Save to local storage
    saveStoredSupabaseConfig(config);

    // Test connection
    const res = await testSupabaseConnection(config);
    setTestResult(res);
    setIsTesting(false);

    if (res.success) {
      onDataRefreshNeeded();
    }
  };

  const handleSeedDatabase = async () => {
    setIsSeeding(true);
    setSeedResult(null);

    const res = await seedCatalogToSupabase(products, reviews);
    setSeedResult(res);
    setIsSeeding(false);

    if (res.success) {
      onDataRefreshNeeded();
    }
  };

  const handleCopySql = () => {
    navigator.clipboard.writeText(SUPABASE_SQL_SCHEMA);
    setCopiedSql(true);
    setTimeout(() => setCopiedSql(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-charcoal/80 backdrop-blur-md animate-fadeIn">
      <div className="relative w-full max-w-2xl bg-[#FCFAF7] border border-gold/40 shadow-2xl rounded-sm overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="bg-charcoal px-6 py-5 text-cream border-b border-gold/30 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-gold/20 border border-gold/40 flex items-center justify-center text-gold">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] tracking-[0.25em] uppercase font-sans text-gold">Realtime Database</span>
                <span className="px-2 py-0.5 text-[9px] uppercase tracking-wider font-sans bg-emerald-950 text-emerald-300 border border-emerald-500/30 rounded-full">
                  PostgreSQL
                </span>
              </div>
              <h2 className="font-serif text-xl text-cream tracking-wide">
                Connect Supabase Database
              </h2>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="text-cream/60 hover:text-cream hover:bg-white/10 p-2 rounded-full transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Selector */}
        <div className="flex border-b border-gold/20 bg-[#F4EFEA] px-6">
          <button
            onClick={() => setActiveTab('config')}
            className={`py-3 px-4 font-sans text-xs tracking-wider uppercase font-medium border-b-2 transition-all flex items-center gap-2 ${
              activeTab === 'config'
                ? 'border-burgundy text-burgundy font-semibold bg-[#FCFAF7]'
                : 'border-transparent text-charcoal/60 hover:text-charcoal'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            Connection & Credentials
          </button>
          <button
            onClick={() => setActiveTab('sql')}
            className={`py-3 px-4 font-sans text-xs tracking-wider uppercase font-medium border-b-2 transition-all flex items-center gap-2 ${
              activeTab === 'sql'
                ? 'border-burgundy text-burgundy font-semibold bg-[#FCFAF7]'
                : 'border-transparent text-charcoal/60 hover:text-charcoal'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            SQL Table Schema
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1 font-sans">
          {activeTab === 'config' ? (
            <>
              <div className="p-4 bg-gold/10 border border-gold/30 rounded-sm">
                <p className="text-xs text-charcoal leading-relaxed">
                  Connect your <strong className="font-semibold text-burgundy">Supabase Project</strong> so that all heirloom sarees, tailored blouses, stock statuses, and customer reviews are stored and fetched live in real-time.
                </p>
              </div>

              <form onSubmit={handleSaveAndTest} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal mb-1.5 flex items-center gap-2">
                    <Globe className="w-3.5 h-3.5 text-gold-dark" />
                    Supabase Project URL
                  </label>
                  <input
                    type="url"
                    placeholder="https://your-project.supabase.co"
                    value={config.url}
                    onChange={(e) => setConfig({ ...config, url: e.target.value.trim() })}
                    required
                    className="w-full px-3.5 py-2.5 bg-white border border-gold/40 rounded-sm text-sm text-charcoal placeholder-charcoal/40 focus:outline-none focus:border-burgundy focus:ring-1 focus:ring-burgundy font-mono text-xs"
                  />
                  <span className="text-[11px] text-charcoal/60 mt-1 block">
                    Found in your Supabase Dashboard → Project Settings → API → Project URL
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal mb-1.5 flex items-center gap-2">
                    <Key className="w-3.5 h-3.5 text-gold-dark" />
                    Supabase Public Anon Key
                  </label>
                  <input
                    type="text"
                    placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                    value={config.anonKey}
                    onChange={(e) => setConfig({ ...config, anonKey: e.target.value.trim() })}
                    required
                    className="w-full px-3.5 py-2.5 bg-white border border-gold/40 rounded-sm text-sm text-charcoal placeholder-charcoal/40 focus:outline-none focus:border-burgundy focus:ring-1 focus:ring-burgundy font-mono text-xs"
                  />
                  <span className="text-[11px] text-charcoal/60 mt-1 block">
                    Found in Supabase Dashboard → Project Settings → API → Project API Keys (anon public)
                  </span>
                </div>

                {testResult && (
                  <div
                    className={`p-3.5 rounded-sm border text-xs flex items-start gap-2.5 ${
                      testResult.success
                        ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
                        : 'bg-rose-50 text-rose-900 border-rose-300'
                    }`}
                  >
                    {testResult.success ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-rose-600 mt-0.5 shrink-0" />
                    )}
                    <div className="leading-relaxed">{testResult.message}</div>
                  </div>
                )}

                <div className="flex gap-3 pt-2">
                  <button
                    type="submit"
                    disabled={isTesting}
                    className="flex-1 py-2.5 px-4 bg-burgundy hover:bg-[#68191E] text-cream text-xs font-medium uppercase tracking-wider rounded-sm transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    {isTesting ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin text-gold" />
                        Testing Connection...
                      </>
                    ) : (
                      <>
                        <RefreshCw className="w-4 h-4 text-gold" />
                        Save & Test Live Connection
                      </>
                    )}
                  </button>
                </div>
              </form>

              {/* Seed Catalog Section */}
              <div className="pt-4 border-t border-gold/20">
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <h3 className="font-serif text-base text-charcoal font-semibold flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-gold" />
                      Sync Products to Database
                    </h3>
                    <p className="text-xs text-charcoal/70">
                      Upload all {products.length} store products and reviews directly to your live Supabase database tables.
                    </p>
                  </div>
                </div>

                {seedResult && (
                  <div
                    className={`my-3 p-3 rounded-sm border text-xs flex items-start gap-2 ${
                      seedResult.success
                        ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
                        : 'bg-rose-50 text-rose-900 border-rose-300'
                    }`}
                  >
                    {seedResult.success ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-rose-600 mt-0.5 shrink-0" />
                    )}
                    <div>{seedResult.message}</div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleSeedDatabase}
                  disabled={isSeeding || !config.url || !config.anonKey}
                  className="w-full mt-2 py-2.5 px-4 bg-charcoal hover:bg-black text-cream text-xs font-medium uppercase tracking-wider rounded-sm transition-all border border-gold/30 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40"
                >
                  {isSeeding ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin text-gold" />
                      Syncing Products to Supabase...
                    </>
                  ) : (
                    <>
                      <UploadCloud className="w-4 h-4 text-gold" />
                      Sync All Products to Live Supabase Tables
                    </>
                  )}
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-charcoal">Supabase SQL Table Definitions</h3>
                  <p className="text-xs text-charcoal/60">
                    Run this SQL script once in your Supabase project's SQL Editor to create the <code className="bg-charcoal/10 px-1 py-0.5 rounded text-burgundy">products</code> and <code className="bg-charcoal/10 px-1 py-0.5 rounded text-burgundy">reviews</code> tables.
                  </p>
                </div>
                <button
                  onClick={handleCopySql}
                  className="px-3 py-1.5 bg-burgundy hover:bg-[#68191E] text-cream text-xs uppercase tracking-wider rounded-sm flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  {copiedSql ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      Copied!
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy SQL
                    </>
                  )}
                </button>
              </div>

              <pre className="p-4 bg-charcoal text-[#F0EBE1] text-xs font-mono rounded-sm overflow-x-auto max-h-80 border border-gold/20 leading-relaxed select-all">
                {SUPABASE_SQL_SCHEMA}
              </pre>

              <div className="flex items-center gap-2 text-xs text-charcoal/70">
                <ExternalLink className="w-3.5 h-3.5 text-gold-dark" />
                <span>
                  Go to <a href="https://supabase.com/dashboard" target="_blank" rel="noreferrer" className="text-burgundy underline font-medium">Supabase Dashboard</a> → SQL Editor → New Query → Paste & Run.
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="bg-[#F4EFEA] px-6 py-3 border-t border-gold/20 flex items-center justify-between text-xs text-charcoal/60">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span>Realtime WebSocket synchronization supported</span>
          </div>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-charcoal/10 hover:bg-charcoal/20 text-charcoal text-xs rounded-sm transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
