import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Exercise } from '../lib/wellnessEngine';
import { ShieldCheck, Plus, Trash2, Loader2, Check, X } from 'lucide-react';

const EMPTY_FORM = {
  name: '',
  suitable_for: '',
  avoid_conditions: '',
  level: 'beginner',
  duration_minutes: 5,
  instructions: '',
  precautions: '',
  video_url: '',
  approved: false,
};

export function AdminPanel() {
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    const { data, error: err } = await supabase
      .from('exercise_library')
      .select('*')
      .order('name');
    if (err) setError('Could not load exercises');
    setExercises((data as Exercise[]) ?? []);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const handleSave = async () => {
    setError(null);
    const payload = {
      name: form.name.trim(),
      suitable_for: form.suitable_for.split(',').map((s) => s.trim()).filter(Boolean),
      avoid_conditions: form.avoid_conditions.split(',').map((s) => s.trim()).filter(Boolean),
      level: form.level,
      duration_minutes: Number(form.duration_minutes) || 5,
      instructions: form.instructions.split('\n').map((s) => s.trim()).filter(Boolean),
      precautions: form.precautions.trim() || null,
      video_url: form.video_url.trim() || null,
      approved: form.approved,
    };

    const { error: err } = editingId
      ? await supabase.from('exercise_library').update(payload).eq('id', editingId)
      : await supabase.from('exercise_library').insert(payload);

    if (err) {
      setError(err.message.includes('admin') ? 'Only admins can manage exercises' : 'Could not save exercise');
      return;
    }
    setForm(EMPTY_FORM);
    setEditingId(null);
    load();
  };

  const handleDelete = async (id: string) => {
    await supabase.from('exercise_library').delete().eq('id', id);
    load();
  };

  const toggleApproved = async (ex: Exercise) => {
    await supabase.from('exercise_library').update({ approved: !ex.approved }).eq('id', ex.id);
    load();
  };

  const startEdit = (ex: Exercise) => {
    setEditingId(ex.id);
    setForm({
      name: ex.name,
      suitable_for: ex.suitable_for.join(', '),
      avoid_conditions: ex.avoid_conditions.filter(Boolean).join(', '),
      level: ex.level,
      duration_minutes: ex.duration_minutes,
      instructions: ex.instructions.join('\n'),
      precautions: ex.precautions ?? '',
      video_url: ex.video_url ?? '',
      approved: ex.approved,
    });
  };

  if (loading) {
    return <Loader2 className="animate-spin text-emerald-500 mx-auto" size={36} />;
  }

  return (
    <div className="w-full max-w-4xl mx-auto space-y-6">
      <div className="bg-gradient-to-b from-slate-800/50 to-slate-900/50 backdrop-blur-xl rounded-2xl border border-slate-700/50 p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-full p-2">
            <ShieldCheck className="w-5 h-5 text-white" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white">Exercise Library Admin</h2>
            <p className="text-slate-400 text-xs">Add, edit and approve exercises. Only approved entries appear to users.</p>
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-4 mb-6">
          <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Exercise name" className="px-4 py-3 bg-slate-700/50 border border-slate-600 rounded-lg text-white text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500" />
          <select value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value })} className="px-4 py-3 bg-slate-700/50 border border-slate-600 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500">
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>
          <input value={form.suitable_for} onChange={(e) => setForm({ ...form, suitable_for: e.target.value })} placeholder="Suits (comma separated): back_pain, stress" className="px-4 py-3 bg-slate-700/50 border border-slate-600 rounded-lg text-white text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500" />
          <input value={form.avoid_conditions} onChange={(e) => setForm({ ...form, avoid_conditions: e.target.value })} placeholder="Avoid for (comma separated): high_bp, pregnancy" className="px-4 py-3 bg-slate-700/50 border border-slate-600 rounded-lg text-white text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500" />
          <input type="number" value={form.duration_minutes} onChange={(e) => setForm({ ...form, duration_minutes: Number(e.target.value) })} placeholder="Duration (minutes)" className="px-4 py-3 bg-slate-700/50 border border-slate-600 rounded-lg text-white text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500" />
          <input value={form.video_url} onChange={(e) => setForm({ ...form, video_url: e.target.value })} placeholder="YouTube URL (leave empty for 'Video coming soon')" className="px-4 py-3 bg-slate-700/50 border border-slate-600 rounded-lg text-white text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500" />
          <textarea value={form.instructions} onChange={(e) => setForm({ ...form, instructions: e.target.value })} placeholder="Steps (one per line)" rows={4} className="md:col-span-2 px-4 py-3 bg-slate-700/50 border border-slate-600 rounded-lg text-white text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500" />
          <input value={form.precautions} onChange={(e) => setForm({ ...form, precautions: e.target.value })} placeholder="Precautions" className="md:col-span-2 px-4 py-3 bg-slate-700/50 border border-slate-600 rounded-lg text-white text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500" />
        </div>

        {error && <p className="text-sm text-red-300 mb-4">{error}</p>}

        <div className="flex gap-3">
          <button
            onClick={handleSave}
            disabled={!form.name.trim() || !form.suitable_for.trim()}
            className="flex items-center gap-2 bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 disabled:from-slate-600 disabled:to-slate-700 text-white font-semibold py-2.5 px-5 rounded-lg transition text-sm"
          >
            {editingId ? <Check size={16} /> : <Plus size={16} />}
            {editingId ? 'Save changes' : 'Add exercise'}
          </button>
          {editingId && (
            <button onClick={() => { setEditingId(null); setForm(EMPTY_FORM); }} className="text-slate-400 hover:text-white text-sm transition">
              Cancel
            </button>
          )}
        </div>
      </div>

      <div className="space-y-3">
        {exercises.map((ex) => (
          <div key={ex.id} className="bg-slate-800/50 rounded-xl border border-slate-700/50 p-4 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="font-semibold text-white text-sm truncate">{ex.name}</p>
              <p className="text-xs text-slate-400 truncate">
                {ex.level} • {ex.suitable_for.join(', ')}
                {ex.video_url ? ' • video set' : ' • no video'}
              </p>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <button
                onClick={() => toggleApproved(ex)}
                className={`text-xs font-semibold px-3 py-1.5 rounded-full transition flex items-center gap-1 ${
                  ex.approved
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'bg-slate-700 text-slate-300 border border-slate-600'
                }`}
              >
                {ex.approved ? <Check size={12} /> : <X size={12} />}
                {ex.approved ? 'Approved' : 'Draft'}
              </button>
              <button onClick={() => startEdit(ex)} className="text-slate-400 hover:text-white text-xs font-medium transition">
                Edit
              </button>
              <button onClick={() => handleDelete(ex.id)} className="text-red-400 hover:text-red-300 transition">
                <Trash2 size={16} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
