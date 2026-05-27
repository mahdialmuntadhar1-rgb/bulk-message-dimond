import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Upload, Send, FileText, X, AlertCircle, CheckCircle2 } from 'lucide-react';
import { uploadCSV, createCampaign } from '../lib/api';

const IRAQ_GOVS = [
  'Baghdad','Erbil','Basra','Sulaymaniyah','Mosul','Najaf',
  'Karbala','Kirkuk','Anbar','Duhok','Babil','Diyala',
  'Wasit','Saladin','Maysan','Dhi Qar','Muthanna','Qadisiyah','Halabja'
];

const BATCH_OPTIONS = [
  { label: 'All at once', value: 99999 },
  { label: '10 per batch', value: 10 },
  { label: '50 per batch', value: 50 },
  { label: '100 per batch', value: 100 },
  { label: '200 per batch', value: 200 },
];

const DELAY_OPTIONS = [
  { label: 'Safe (3s between batches)', value: 3000 },
  { label: 'Normal (2s)', value: 2000 },
  { label: 'Fast (1s)', value: 1000 },
  { label: 'Aggressive (500ms)', value: 500 },
];

export default function NewCampaign() {
  const navigate = useNavigate();
  const fileRef = useRef();

  const [csvData, setCsvData] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');

  const [name, setName] = useState('');
  const [template, setTemplate] = useState('');
  const [selectedGovs, setSelectedGovs] = useState([]);
  const [selectedCats, setSelectedCats] = useState([]);
  const [batchSize, setBatchSize] = useState(50);
  const [delayMs, setDelayMs] = useState(2000);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleFileChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploading(true);
    setUploadError('');
    try {
      const { data } = await uploadCSV(file);
      setCsvData(data.data);
    } catch (err) {
      setUploadError(err.response?.data?.error || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const toggleGov = (g) => setSelectedGovs(prev => prev.includes(g) ? prev.filter(x => x !== g) : [...prev, g]);
  const toggleCat = (c) => setSelectedCats(prev => prev.includes(c) ? prev.filter(x => x !== c) : [...prev, c]);
  const allGovs = () => setSelectedGovs(IRAQ_GOVS);
  const clearGovs = () => setSelectedGovs([]);

  const filteredContacts = csvData?.contacts?.filter(c => {
    if (selectedGovs.length && !selectedGovs.includes(c.governorate)) return false;
    if (selectedCats.length && !selectedCats.includes(c.category)) return false;
    return true;
  }) || [];

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name || !template) return setError('Name and message template are required');
    if (!csvData?.contacts?.length) return setError('Upload a CSV file first');
    setSubmitting(true);
    setError('');
    try {
      const payload = {
        name,
        template,
        batchSize: Number(batchSize),
        delayMs: Number(delayMs),
        contacts: filteredContacts.length ? filteredContacts : csvData.contacts,
        governorates: selectedGovs.length ? selectedGovs : undefined,
        categories: selectedCats.length ? selectedCats : undefined,
      };
      const { data } = await createCampaign(payload);
      navigate(`/monitor/${data.data.id}`);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to start campaign');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h2 className="text-2xl font-black text-white">New Campaign</h2>
        <p className="text-gray-500 text-sm mt-1">Upload contacts, set filters, and launch your bulk message.</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">

        {/* Step 1: CSV Upload */}
        <section className="bg-gray-900 border border-gray-800 rounded-2xl p-5 space-y-4">
          <h3 className="text-sm font-bold text-gray-300 flex items-center gap-2"><FileText className="w-4 h-4 text-indigo-400" /> Step 1 — Upload Contacts CSV</h3>

          <div
            onClick={() => fileRef.current?.click()}
            className="border-2 border-dashed border-gray-700 hover:border-indigo-500 rounded-xl p-8 text-center cursor-pointer transition-all"
          >
            <Upload className="w-8 h-8 text-gray-600 mx-auto mb-2" />
            <p className="text-sm text-gray-400">Click to upload <span className="text-indigo-400 font-semibold">.csv</span> file</p>
            <p className="text-xs text-gray-600 mt-1">Columns: phone, name (opt), governorate (opt), category (opt)</p>
            <input ref={fileRef} type="file" accept=".csv" className="hidden" onChange={handleFileChange} />
          </div>

          {uploading && <p className="text-xs text-indigo-400 animate-pulse">Parsing CSV...</p>}
          {uploadError && <p className="text-xs text-red-400 flex items-center gap-1"><AlertCircle className="w-3 h-3" />{uploadError}</p>}

          {csvData && (
            <div className="bg-gray-800 rounded-xl p-4 space-y-2">
              <div className="flex items-center gap-2 text-sm text-emerald-400 font-bold">
                <CheckCircle2 className="w-4 h-4" /> CSV Loaded
              </div>
              <div className="grid grid-cols-4 gap-3 text-center text-xs">
                <Stat label="Total" value={csvData.total} color="text-white" />
                <Stat label="Valid" value={csvData.valid} color="text-emerald-400" />
                <Stat label="Invalid" value={csvData.invalid} color="text-red-400" />
                <Stat label="Filtered" value={filteredContacts.length || csvData.valid} color="text-indigo-400" />
              </div>
              {/* Preview table */}
              <div className="overflow-x-auto mt-2 rounded-lg border border-gray-700">
                <table className="w-full text-xs">
                  <thead className="bg-gray-700 text-gray-400">
                    <tr>{['Phone','Name','Governorate','Category'].map(h=><th key={h} className="px-3 py-2 text-left">{h}</th>)}</tr>
                  </thead>
                  <tbody>
                    {csvData.contacts.slice(0, 8).map((c, i) => (
                      <tr key={i} className="border-t border-gray-700/50">
                        <td className="px-3 py-1.5 font-mono text-gray-300">{c.phone}</td>
                        <td className="px-3 py-1.5 text-gray-400">{c.name || '—'}</td>
                        <td className="px-3 py-1.5 text-gray-400">{c.governorate || '—'}</td>
                        <td className="px-3 py-1.5 text-gray-400">{c.category || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {csvData.contacts.length > 8 && (
                  <p className="text-center text-xs text-gray-600 py-2">+{csvData.contacts.length - 8} more rows</p>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Step 2: Filters */}
        {csvData && (
          <section className="bg-gray-900 border border-gray-800 rounded-2xl p-5 space-y-4">
            <h3 className="text-sm font-bold text-gray-300">Step 2 — Filter Contacts</h3>

            <div>
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs text-gray-500 font-semibold uppercase tracking-wider">Governorates</p>
                <div className="flex gap-2">
                  <button type="button" onClick={allGovs} className="text-[10px] text-indigo-400 hover:underline">All</button>
                  <button type="button" onClick={clearGovs} className="text-[10px] text-gray-500 hover:underline">None</button>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {IRAQ_GOVS.map(g => (
                  <label key={g} className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs cursor-pointer border transition-all ${selectedGovs.includes(g) ? 'bg-indigo-600/20 border-indigo-500 text-indigo-300' : 'border-gray-700 text-gray-500 hover:border-gray-600'}`}>
                    <input type="checkbox" className="hidden" checked={selectedGovs.includes(g)} onChange={() => toggleGov(g)} />
                    {g}
                  </label>
                ))}
              </div>
            </div>

            {csvData.categories?.length > 0 && (
              <div>
                <p className="text-xs text-gray-500 font-semibold uppercase tracking-wider mb-2">Categories</p>
                <div className="flex flex-wrap gap-2">
                  {csvData.categories.map(c => (
                    <label key={c} className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs cursor-pointer border transition-all ${selectedCats.includes(c) ? 'bg-emerald-600/20 border-emerald-500 text-emerald-300' : 'border-gray-700 text-gray-500 hover:border-gray-600'}`}>
                      <input type="checkbox" className="hidden" checked={selectedCats.includes(c)} onChange={() => toggleCat(c)} />
                      {c}
                    </label>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* Step 3: Campaign Config */}
        <section className="bg-gray-900 border border-gray-800 rounded-2xl p-5 space-y-4">
          <h3 className="text-sm font-bold text-gray-300">Step 3 — Campaign Settings</h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs text-gray-500 font-semibold uppercase tracking-wider block mb-1.5">Campaign Name</label>
              <input value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Ramadan Promo 2026" className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500 placeholder-gray-600" />
            </div>
            <div>
              <label className="text-xs text-gray-500 font-semibold uppercase tracking-wider block mb-1.5">Batch Size</label>
              <select value={batchSize} onChange={e => setBatchSize(e.target.value)} className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500">
                {BATCH_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs text-gray-500 font-semibold uppercase tracking-wider block mb-1.5">Delay Between Batches</label>
            <div className="flex gap-2">
              {DELAY_OPTIONS.map(o => (
                <label key={o.value} className={`flex-1 text-center px-2 py-2 rounded-lg text-xs cursor-pointer border transition-all ${delayMs === o.value ? 'bg-indigo-600/20 border-indigo-500 text-indigo-300' : 'border-gray-700 text-gray-500 hover:border-gray-600'}`}>
                  <input type="radio" className="hidden" checked={delayMs === o.value} onChange={() => setDelayMs(o.value)} />
                  {o.label}
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs text-gray-500 font-semibold uppercase tracking-wider block mb-1.5">Message Template</label>
            <textarea
              value={template}
              onChange={e => setTemplate(e.target.value)}
              rows={4}
              placeholder="Hello! We have a special offer for you this season..."
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500 placeholder-gray-600 resize-none"
            />
            <p className="text-xs text-gray-600 mt-1">{template.length} characters</p>
          </div>
        </section>

        {error && (
          <div className="flex items-center gap-2 bg-red-950/40 border border-red-500/20 rounded-xl px-4 py-3 text-red-400 text-sm">
            <AlertCircle className="w-4 h-4 shrink-0" /> {error}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 rounded-xl font-black text-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
        >
          <Send className="w-4 h-4" />
          {submitting ? 'Launching Campaign...' : `Launch Campaign${filteredContacts.length ? ` (${filteredContacts.length} contacts)` : ''}`}
        </button>
      </form>
    </div>
  );
}

function Stat({ label, value, color }) {
  return (
    <div className="bg-gray-700/50 rounded-lg py-2 px-1">
      <p className={`text-lg font-black ${color}`}>{value}</p>
      <p className="text-gray-500 text-[10px] uppercase tracking-wider">{label}</p>
    </div>
  );
}
