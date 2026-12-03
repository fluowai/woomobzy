import React, { useEffect, useState } from 'react';
import { ExternalLink, FileQuestion, Loader2, Plus, Workflow } from 'lucide-react';
import { toast } from 'sonner';
import { funnelsService, type FunnelBot } from '../services/funnels';

const Funnels: React.FC = () => {
  const [funnels, setFunnels] = useState<FunnelBot[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  const load = async () => {
    try { setLoading(true); setFunnels(await funnelsService.list()); }
    catch (error) { toast.error(error instanceof Error ? error.message : 'Não foi possível carregar os funis.'); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const create = async () => {
    const title = window.prompt('Nome do novo funil');
    if (!title?.trim()) return;
    try {
      setCreating(true);
      const slug = title.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 90);
      await funnelsService.create({ title: title.trim(), slug, kind: 'funnel' });
      toast.success('Funil criado como rascunho.');
      await load();
    } catch (error) { toast.error(error instanceof Error ? error.message : 'Não foi possível criar o funil.'); }
    finally { setCreating(false); }
  };

  const builderUrl = String(import.meta.env.VITE_TYPEBOT_BUILDER_URL || '').replace(/\/$/, '');
  return <div className="mx-auto w-full max-w-7xl space-y-6 pb-10">
    <header className="flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
      <div><div className="mb-2 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-orange-600"><Workflow size={16} /> Automação imobiliária</div><h1 className="text-3xl font-bold text-slate-950">Funis</h1><p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">Crie experiências conversacionais com a tecnologia Typebot e conecte cada resposta ao CRM Imobzy.</p></div>
      <button type="button" disabled={creating} onClick={create} className="inline-flex h-11 items-center justify-center gap-2 rounded-md bg-orange-600 px-5 text-sm font-bold text-white shadow-lg shadow-orange-600/20 hover:bg-orange-700 disabled:opacity-50">{creating ? <Loader2 className="animate-spin" size={18} /> : <Plus size={18} />} Novo funil</button>
    </header>
    {loading ? <div className="flex min-h-64 items-center justify-center text-slate-400"><Loader2 className="animate-spin" size={28} /></div> : funnels.length === 0 ? <div className="border border-dashed border-slate-300 bg-white px-6 py-16 text-center"><FileQuestion className="mx-auto text-orange-500" size={34} /><h2 className="mt-4 text-lg font-bold text-slate-900">Nenhum funil criado</h2><p className="mt-2 text-sm text-slate-500">Crie o primeiro funil para abrir o editor white-label.</p></div> : <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{funnels.map((funnel) => <article key={funnel.id} className="border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-start justify-between gap-3"><div><span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{funnel.kind === 'quiz' ? 'Quiz' : 'Funil'} · {funnel.status}</span><h2 className="mt-2 text-lg font-bold text-slate-950">{funnel.title}</h2></div><span className="h-2.5 w-2.5 rounded-full bg-amber-500" /></div><p className="mt-4 text-xs text-slate-500">Motor: {funnel.engine === 'typebot' ? 'Typebot Imobzy' : 'Legacy'}</p><div className="mt-4 flex flex-wrap gap-3">{funnel.typebot_id && builderUrl && <a href={`${builderUrl}/typebots/${encodeURIComponent(funnel.typebot_id)}`} target="_blank" rel="noreferrer" className="text-sm font-bold text-slate-700 hover:text-orange-600">Editar no Builder</a>}{funnel.public_url && <a href={funnel.public_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm font-bold text-orange-600 hover:text-orange-700">Abrir experiência pública <ExternalLink size={15} /></a>}</div></article>)}</section>}
  </div>;
};

export default Funnels;
