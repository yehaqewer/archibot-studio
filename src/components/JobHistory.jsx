import React, { useState, useMemo } from 'react';
import {
  Search,
  Download,
  Trash2,
  ExternalLink,
  CheckCircle2,
  Loader2,
  XCircle,
  Clock,
} from 'lucide-react';
import { api } from '../api.js';

export default function JobHistory({ jobs, bots, onInspectJob, onRefreshJobs }) {
  const [filterBot, setFilterBot] = useState('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    return jobs.filter((job) => {
      if (filterBot !== 'all' && job.botId !== filterBot) return false;
      if (query.trim()) {
        const q = query.toLowerCase();
        return (
          job.clientName?.toLowerCase().includes(q) ||
          job.botName?.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [jobs, filterBot, query]);

  const handleDelete = async (e, id) => {
    e.stopPropagation();
    await api.deleteJob(id);
    onRefreshJobs();
  };

  return (
    <div className="space-y-5">
      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            onClick={() => setFilterBot('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
              filterBot === 'all'
                ? 'bg-[#E2B86B] border-[#E2B86B] text-[#0B0D11]'
                : 'bg-[#11141C] border-white/10 text-zinc-300 hover:border-white/25'
            }`}
          >
            All Jobs ({jobs.length})
          </button>
          {bots.map((bot) => (
            <button
              key={bot.id}
              onClick={() => setFilterBot(bot.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
                filterBot === bot.id
                  ? 'bg-[#E2B86B] border-[#E2B86B] text-[#0B0D11]'
                  : 'bg-[#11141C] border-white/10 text-zinc-300 hover:border-white/25'
              }`}
            >
              {bot.shortName}
            </button>
          ))}
        </div>

        <div className="relative min-w-[240px]">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search client projects..."
            className="w-full rounded-xl bg-[#11141C] border border-white/10 pl-9 pr-3.5 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#E2B86B]/60"
          />
        </div>
      </div>

      {/* Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-[#11141C] border border-white/8 py-16 text-center">
          <Clock className="w-8 h-8 text-zinc-600 mx-auto mb-3" />
          <p className="text-sm font-medium text-zinc-300">No automation jobs yet</p>
          <p className="text-xs text-zinc-500 mt-1">
            Dispatch a house photo in the Studio Workspace to see completed bot outputs here.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((job) => (
            <div
              key={job.id}
              onClick={() => onInspectJob(job.id)}
              className="group rounded-2xl bg-[#11141C] border border-white/8 hover:border-[#E2B86B]/45 overflow-hidden transition cursor-pointer flex flex-col"
            >
              <div className="relative aspect-[16/10] bg-[#090B0F] overflow-hidden border-b border-white/8">
                {job.outputUrl ? (
                  <img
                    src={job.outputUrl}
                    alt={job.clientName}
                    className="w-full h-full object-cover group-hover:scale-[1.02] transition duration-300"
                  />
                ) : job.inputUrl ? (
                  <img
                    src={job.inputUrl}
                    alt={job.clientName}
                    className="w-full h-full object-cover opacity-40"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs text-zinc-600">
                    No preview
                  </div>
                )}

                <div className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-md text-[10px] font-mono font-semibold bg-black/75 backdrop-blur-md text-zinc-200 border border-white/10">
                  {job.botName}
                </div>

                <div className="absolute top-2.5 right-2.5">
                  {job.status === 'completed' && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                      <CheckCircle2 className="w-3 h-3" /> Done
                    </span>
                  )}
                  {job.status === 'running' && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                      <Loader2 className="w-3 h-3 animate-spin" /> Running
                    </span>
                  )}
                  {job.status === 'failed' && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-red-500/20 text-red-300 border border-red-500/30">
                      <XCircle className="w-3 h-3" /> Failed
                    </span>
                  )}
                </div>
              </div>

              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <h4 className="text-sm font-semibold text-white truncate">
                    {job.clientName}
                  </h4>
                  <p className="text-[11px] text-zinc-500 mt-0.5 font-mono">
                    {new Date(job.createdAt).toLocaleString()}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-white/6">
                  <span className="text-[11px] text-zinc-400 inline-flex items-center gap-1 group-hover:text-[#E2B86B] transition">
                    <ExternalLink className="w-3.5 h-3.5" /> Inspect
                  </span>
                  <div className="flex items-center gap-1.5">
                    {job.outputUrl && (
                      <a
                        href={job.outputUrl}
                        download={`${job.clientName.replace(/\s+/g, '-').toLowerCase()}-${job.botId}.png`}
                        onClick={(e) => e.stopPropagation()}
                        className="p-1.5 rounded-lg bg-white/5 hover:bg-white/12 text-zinc-300 hover:text-white transition"
                        title="Download PNG"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </a>
                    )}
                    <button
                      onClick={(e) => handleDelete(e, job.id)}
                      className="p-1.5 rounded-lg bg-white/5 hover:bg-red-500/20 text-zinc-400 hover:text-red-300 transition cursor-pointer"
                      title="Delete job"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
