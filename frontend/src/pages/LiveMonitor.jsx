import React, { useState, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { getCampaigns, getCampaignStats, pauseCampaign, resumeCampaign, stopCampaign, retryFailed } from '../lib/api';
import { useSocket } from '../lib/useSocket';
import { Radio, Pause, Play, StopCircle, RefreshCw, CheckCircle2, XCircle, Clock, Wifi, WifiOff } from 'lucide-react';

const MAX_LOGS = 50;

const STATUS_DOT = {
  SENT:      'bg-emerald-400',
  FAILED:    'bg-red-400',
  RETRY:     'bg-yellow-400',
  PENDING:   'bg-gray-500',
  SKIPPED:   'bg-gray-600',
};

export default function LiveMonitor() {
  const { id: paramId } = useParams();
  const { on, connected } = useSocket();

  const { data: campaigns } = useQuery({
    queryKey: ['campaigns'],
    queryFn: () => getCampaigns().then(r => r.data.data),
  });

  const [activeCampaignId, setActiveCampaignId] = useState(paramId || '');

  useEffect(() => {
    if (paramId) setActiveCampaignId(paramId);
    else if (campaigns?.length && !activeCampaignId) setActiveCampaignId(campaigns[0].id);
  }, [paramId, campaigns]);

  const [stats, setStats] = useState({ total: 0, sent: 0, failed: 0, pending: 0 });
  const [campaignStatus, setCampaignStatus] = useState('PENDING');
  const [liveLogs, setLiveLogs] = useState([]);
  const [actionLoading, setActionLoading] = useState('');
  const logsEndRef = useRef(null);

  const { data: initialStats, refetch: refetchStats } = useQuery({
    queryKey: ['stats', activeCampaignId],
    queryFn: () => activeCampaignId ? getCampaignStats(activeCampaignId).then(r => r.data.data) : null,
    enabled: !!activeCampaignId,
  });

  const { data: campaignInfo, refetch: refetchInfo } = useQuery({
    queryKey: ['campaign', activeCampaignId],
    queryFn: () => activeCampaignId
      ? getCampaigns().then(r => r.data.data.find(c => c.id === activeCampaignId))
      : null,
    enabled: !!activeCampaignId,
    refetchInterval: 4000,
  });

  useEffect(() => { if (initialStats) setStats(initialStats); }, [initialStats]);
  useEffect(() => { if (campaignInfo) setCampaignStatus(campaignInfo.status); }, [campaignInfo]);

  // Auto-scroll logs
  useEffect(() => { logsEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [liveLogs]);

  // Socket listeners
  useEffect(() => {
    if (!activeCampaignId) return;

    const offUpdate = on('campaign:update', (data) => {
      if (data.campaignId !== activeCampaignId) return;
      setStats({ total: data.total, sent: data.sent, failed: data.failed, pending: data.pending });
    });
    const offLog = on('campaign:log', (data) => {
      if (data.campaignId !== activeCampaignId) return;
      setLiveLogs(prev => [{
        id: data.logId,
        phone: data.phone,
        status: data.status,
        error: data.error,
        ts: data.ts,
      }, ...prev].slice(0, MAX_LOGS));
    });
    const offDone = on('campaign:done', (data) => {
      if (data.campaignId === activeCampaignId) { setCampaignStatus('COMPLETED'); refetchStats(); }
    });
    const offPaused = on('campaign:paused', (data) => {
      if (data.campaignId === activeCampaignId) setCampaignStatus('PAUSED');
    });
    const offResumed = on('campaign:resumed', (data) => {
      if (data.campaignId === activeCampaignId) setCampaignStatus('RUNNING');
    });
    const offStopped = on('campaign:stopped', (data) => {
      if (data.campaignId === activeCampaignId) setCampaignStatus('FAILED');
    });

    return () => { offUpdate(); offLog(); offDone(); offPaused(); offResumed(); offStopped(); };
  }, [activeCampaignId, on]);

  const pct = stats.total > 0 ? Math.round((stats.sent / stats.total) * 100) : 0;

  const handleAction = async (action) => {
    if (!activeCampaignId) return;
    setActionLoading(action);
    try {
      if (action === 'pause') await pauseCampaign(activeCampaignId);
      if (action === 'resume') await resumeCampaign(activeCampaignId);
      if (action === 'stop') await stopCampaign(activeCampaignId);
      if (action === 'retry') await retryFailed(activeCampaignId);
      refetchStats(); refetchInfo();
    } finally { setActionLoading(''); }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-black text-white flex items-center gap-2">
            <Radio className={`w-5 h-5 ${campaignStatus === 'RUNNING' ? 'text-indigo-400 animate-pulse' : 'text-gray-600'}`} />
            Live Monitor
          </h2>
          <p className="text-gray-500 text-sm mt-1">Real-time campaign tracking</p>
        </div>
        <div className={`flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full border ${connected ? 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10' : 'text-gray-500 border-gray-700 bg-gray-800'}`}>
          {connected ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
          {connected ? 'Live' : 'Disconnected'}
        </div>
      </div>

      {/* Campaign selector */}
      <div className="flex items-center gap-3">
        <label className="text-xs text-gray-500 font-semibold shrink-0">Campaign:</label>
        <select
          value={activeCampaignId}
          onChange={e => { setActiveCampaignId(e.target.value); setLiveLogs([]); }}
          className="flex-1 bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
        >
          <option value="">— Select a campaign —</option>
          {campaigns?.map(c => (
            <option key={c.id} value={c.id}>{c.name} ({c.status})</option>
          ))}
        </select>
        <button onClick={() => { refetchStats(); refetchInfo(); }} className="text-xs text-gray-400 hover:text-white bg-gray-800 border border-gray-700 px-3 py-2 rounded-lg transition cursor-pointer flex items-center gap-1.5">
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      {activeCampaignId && (
        <>
          {/* Controls */}
          <div className="flex gap-2 flex-wrap">
            {campaignStatus === 'RUNNING' && (
              <ActionBtn icon={<Pause className="w-3.5 h-3.5" />} label="Pause" color="yellow" loading={actionLoading === 'pause'} onClick={() => handleAction('pause')} />
            )}
            {campaignStatus === 'PAUSED' && (
              <ActionBtn icon={<Play className="w-3.5 h-3.5" />} label="Resume" color="indigo" loading={actionLoading === 'resume'} onClick={() => handleAction('resume')} />
            )}
            {(campaignStatus === 'RUNNING' || campaignStatus === 'PAUSED') && (
              <ActionBtn icon={<StopCircle className="w-3.5 h-3.5" />} label="Stop" color="red" loading={actionLoading === 'stop'} onClick={() => handleAction('stop')} />
            )}
            {stats.failed > 0 && (
              <ActionBtn icon={<RefreshCw className="w-3.5 h-3.5" />} label={`Retry ${stats.failed} Failed`} color="orange" loading={actionLoading === 'retry'} onClick={() => handleAction('retry')} />
            )}
          </div>

          {/* Stats cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <StatCard label="Total" value={stats.total} icon={<Clock className="w-4 h-4 text-gray-500" />} color="text-white" bg="bg-gray-800" />
            <StatCard label="Sent" value={stats.sent} icon={<CheckCircle2 className="w-4 h-4 text-emerald-400" />} color="text-emerald-400" bg="bg-emerald-950/30" />
            <StatCard label="Failed" value={stats.failed} icon={<XCircle className="w-4 h-4 text-red-400" />} color="text-red-400" bg="bg-red-950/30" />
            <StatCard label="Pending" value={stats.pending} icon={<Radio className="w-4 h-4 text-indigo-400" />} color="text-indigo-400" bg="bg-indigo-950/30" />
          </div>

          {/* Progress bar */}
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-4 space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-gray-400 font-semibold">Progress</span>
              <span className="text-white font-black">{pct}%</span>
            </div>
            <div className="h-3 bg-gray-800 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-indigo-500 to-emerald-400 rounded-full transition-all duration-700"
                style={{ width: `${pct}%` }}
              />
            </div>
            <div className="flex justify-between text-[10px] text-gray-600">
              <span>{stats.sent} sent of {stats.total}</span>
              <span className={`font-bold ${campaignStatus === 'RUNNING' ? 'text-indigo-400 animate-pulse' : campaignStatus === 'COMPLETED' ? 'text-emerald-400' : 'text-gray-500'}`}>
                {campaignStatus}
              </span>
            </div>
          </div>

          {/* Live log feed */}
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-4 space-y-3">
            <h3 className="text-sm font-bold text-gray-400 flex items-center gap-2">
              <Radio className="w-3.5 h-3.5 text-indigo-400" /> Live Log Feed
              <span className="ml-auto text-[10px] text-gray-600">Last {Math.min(liveLogs.length, MAX_LOGS)} events</span>
            </h3>
            <div className="h-64 overflow-y-auto space-y-1.5 pr-1 scrollbar-thin scrollbar-thumb-gray-700">
              {liveLogs.length === 0 ? (
                <p className="text-xs text-gray-600 text-center py-8">Waiting for messages...</p>
              ) : liveLogs.map((log, i) => (
                <div key={`${log.id}-${i}`} className="flex items-center gap-2.5 text-xs bg-gray-800/60 rounded-lg px-3 py-1.5 font-mono">
                  <span className={`w-2 h-2 rounded-full shrink-0 ${STATUS_DOT[log.status] || 'bg-gray-600'}`} />
                  <span className="text-gray-300 w-36 shrink-0">{log.phone}</span>
                  <span className={`font-bold w-16 shrink-0 ${
                    log.status === 'SENT' ? 'text-emerald-400' :
                    log.status === 'FAILED' ? 'text-red-400' :
                    log.status === 'RETRY' ? 'text-yellow-400' : 'text-gray-500'
                  }`}>{log.status}</span>
                  {log.error && <span className="text-red-400/70 truncate">{log.error}</span>}
                  <span className="ml-auto text-gray-600 shrink-0">{new Date(log.ts).toLocaleTimeString()}</span>
                </div>
              ))}
              <div ref={logsEndRef} />
            </div>
          </div>
        </>
      )}

      {!activeCampaignId && (
        <div className="text-center py-20 text-gray-600">
          <Radio className="w-12 h-12 mx-auto mb-4 opacity-30" />
          <p className="text-sm">Select a campaign above to monitor, or <Link to="/" className="text-indigo-400 hover:underline">create a new one →</Link></p>
        </div>
      )}
    </div>
  );
}

function StatCard({ label, value, icon, color, bg }) {
  return (
    <div className={`${bg} border border-gray-800 rounded-xl p-4 flex items-center gap-3`}>
      {icon}
      <div>
        <p className={`text-xl font-black ${color}`}>{value}</p>
        <p className="text-[10px] text-gray-500 uppercase tracking-wider">{label}</p>
      </div>
    </div>
  );
}

function ActionBtn({ icon, label, color, loading, onClick }) {
  const colors = {
    yellow: 'bg-yellow-600/20 border-yellow-500/30 text-yellow-300 hover:bg-yellow-600/40',
    indigo: 'bg-indigo-600/20 border-indigo-500/30 text-indigo-300 hover:bg-indigo-600/40',
    red:    'bg-red-600/20 border-red-500/30 text-red-300 hover:bg-red-600/40',
    orange: 'bg-orange-600/20 border-orange-500/30 text-orange-300 hover:bg-orange-600/40',
  };
  return (
    <button
      onClick={onClick}
      disabled={loading}
      className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-bold transition cursor-pointer disabled:opacity-50 ${colors[color]}`}
    >
      {loading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : icon}
      {label}
    </button>
  );
}
