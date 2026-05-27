import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { getCampaigns, retryFailed } from '../lib/api';
import { Radio, RefreshCw, CheckCircle2, XCircle, Clock, PauseCircle } from 'lucide-react';

const STATUS_STYLES = {
  RUNNING:   { cls: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30', icon: <Radio className="w-3 h-3 animate-pulse" /> },
  PAUSED:    { cls: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30', icon: <PauseCircle className="w-3 h-3" /> },
  COMPLETED: { cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30', icon: <CheckCircle2 className="w-3 h-3" /> },
  FAILED:    { cls: 'bg-red-500/20 text-red-300 border-red-500/30', icon: <XCircle className="w-3 h-3" /> },
  PENDING:   { cls: 'bg-gray-500/20 text-gray-300 border-gray-500/30', icon: <Clock className="w-3 h-3" /> },
};

export default function CampaignsList() {
  const { data, isLoading, refetch } = useQuery({
    queryKey: ['campaigns'],
    queryFn: () => getCampaigns().then(r => r.data.data),
    refetchInterval: 5000,
  });

  const handleRetry = async (id, e) => {
    e.preventDefault();
    await retryFailed(id);
    refetch();
  };

  if (isLoading) return <div className="text-gray-500 text-sm">Loading campaigns...</div>;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-black text-white">Campaigns</h2>
          <p className="text-gray-500 text-sm mt-1">{data?.length || 0} total campaigns</p>
        </div>
        <button onClick={refetch} className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-white bg-gray-800 px-3 py-2 rounded-lg transition cursor-pointer">
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      {!data?.length ? (
        <div className="text-center py-20 text-gray-600">
          <Radio className="w-12 h-12 mx-auto mb-4 opacity-30" />
          <p className="text-sm">No campaigns yet. <Link to="/" className="text-indigo-400 hover:underline">Create one →</Link></p>
        </div>
      ) : (
        <div className="space-y-3">
          {data.map(c => {
            const style = STATUS_STYLES[c.status] || STATUS_STYLES.PENDING;
            const pct = c.totalCount > 0 ? Math.round((c.sentCount / c.totalCount) * 100) : 0;
            return (
              <Link key={c.id} to={`/monitor/${c.id}`} className="block bg-gray-900 border border-gray-800 hover:border-gray-700 rounded-2xl p-5 transition-all group">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2.5 mb-1">
                      <span className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${style.cls}`}>
                        {style.icon} {c.status}
                      </span>
                      <h3 className="font-bold text-white text-sm truncate group-hover:text-indigo-300 transition">{c.name}</h3>
                    </div>
                    <p className="text-xs text-gray-600 font-mono truncate">ID: {c.id}</p>
                    <p className="text-[11px] text-gray-500 mt-1 truncate">"{c.template?.slice(0, 80)}..."</p>
                  </div>
                  <div className="text-right shrink-0 space-y-1">
                    <p className="text-xs text-gray-500">{new Date(c.createdAt).toLocaleDateString()}</p>
                    <p className="text-xs text-gray-400">{c.sentCount}/{c.totalCount} sent</p>
                    {c.failedCount > 0 && (
                      <button
                        onClick={(e) => handleRetry(c.id, e)}
                        className="text-[10px] text-red-400 hover:text-white bg-red-950/30 hover:bg-red-600 border border-red-500/20 px-2 py-1 rounded-lg transition cursor-pointer flex items-center gap-1"
                      >
                        <RefreshCw className="w-2.5 h-2.5" /> Retry {c.failedCount} failed
                      </button>
                    )}
                  </div>
                </div>

                {/* Progress bar */}
                <div className="mt-3 h-1.5 bg-gray-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-indigo-500 to-emerald-500 transition-all duration-500"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="flex justify-between text-[10px] text-gray-600 mt-1">
                  <span>{pct}% complete</span>
                  <span>Batch: {c.batchSize} · Delay: {c.delayMs}ms</span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
