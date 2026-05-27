import React from 'react';
import { Routes, Route, NavLink } from 'react-router-dom';
import { LayoutDashboard, PlusCircle, Radio } from 'lucide-react';
import NewCampaign from './pages/NewCampaign';
import CampaignsList from './pages/CampaignsList';
import LiveMonitor from './pages/LiveMonitor';

function NavItem({ to, icon: Icon, label }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-all ${
          isActive ? 'bg-indigo-600 text-white' : 'text-gray-400 hover:text-white hover:bg-gray-800'
        }`
      }
    >
      <Icon className="w-4 h-4" />
      {label}
    </NavLink>
  );
}

export default function App() {
  return (
    <div className="flex min-h-screen bg-gray-950 text-white">
      {/* Sidebar */}
      <aside className="w-56 shrink-0 bg-gray-900 border-r border-gray-800 p-4 flex flex-col gap-1">
        <div className="mb-6 px-1">
          <h1 className="text-lg font-black text-indigo-400 tracking-tight">💎 BulkMsg</h1>
          <p className="text-[10px] text-gray-600 mt-0.5">Messaging Dashboard</p>
        </div>
        <NavItem to="/" icon={PlusCircle} label="New Campaign" />
        <NavItem to="/campaigns" icon={LayoutDashboard} label="Campaigns" />
        <NavItem to="/monitor" icon={Radio} label="Live Monitor" />
      </aside>

      {/* Main */}
      <main className="flex-1 overflow-auto p-6">
        <Routes>
          <Route path="/" element={<NewCampaign />} />
          <Route path="/campaigns" element={<CampaignsList />} />
          <Route path="/monitor" element={<LiveMonitor />} />
          <Route path="/monitor/:id" element={<LiveMonitor />} />
        </Routes>
      </main>
    </div>
  );
}
