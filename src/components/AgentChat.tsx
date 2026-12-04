import { Crown, Lock, Sparkles, Loader2, ShieldCheck, Send } from 'lucide-react';
import { useEffect, useState, useCallback, useRef } from 'react';
import { supabase } from '../lib/supabase';

type ChatMessage = {
  id: string;
  sender_id: string;
  content: string;
  created_at: string;
};

type AgentChatProps = {
  userId: string;
  onLockedClick: () => void;
};

export function AgentChat({ userId, onLockedClick }: AgentChatProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    const { data, error: err } = await supabase
      .from('chat_messages')
      .select('id, sender_id, content, created_at')
      .order('created_at', { ascending: true });
    if (err) {
      setError('Chat is available for VIP members');
      setMessages([]);
      return;
    }
    setError(null);
    setMessages((data as ChatMessage[]) ?? []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSend = async () => {
    const content = draft.trim();
    if (!content || sending) return;
    setSending(true);
    const { error: sendErr } = await supabase
      .from('chat_messages')
      .insert({ sender_id: userId, content });
    if (sendErr) {
      setError('Message could not be sent');
    } else {
      setDraft('');
      await load();
    }
    setSending(false);
  };

  return (
    <div className="bg-gradient-to-b from-slate-800/50 to-slate-900/50 backdrop-blur-xl rounded-2xl border border-slate-700/50 p-8">
      <div className="flex items-center gap-3 mb-6">
        <div className="bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-full p-2">
          <ShieldCheck className="w-5 h-5 text-white" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-white">Chat with Verified Agent</h2>
          <p className="text-slate-400 text-xs">Talk to a verified health agent about your goals</p>
        </div>
      </div>

      {error ? (
        <div className="text-center py-12">
          <Lock size={40} className="mx-auto text-amber-400 mb-4" />
          <p className="text-slate-300 mb-4">{error}</p>
          <button
            onClick={onLockedClick}
            className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-semibold py-2 px-6 rounded-lg transition transform hover:scale-105 active:scale-95"
          >
            Upgrade to VIP
          </button>
        </div>
      ) : (
        <>
          <div className="space-y-3 mb-4 max-h-96 overflow-y-auto">
            {messages.length === 0 && (
              <p className="text-slate-500 text-sm text-center py-8">
                No messages yet. Say hello to your verified agent.
              </p>
            )}
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.sender_id === userId ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[75%] px-4 py-2 rounded-2xl text-sm ${
                    msg.sender_id === userId
                      ? 'bg-emerald-500/20 border border-emerald-500/30 text-emerald-50'
                      : 'bg-slate-700/50 border border-slate-600 text-slate-200'
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            ))}
            <div ref={bottomRef} />
          </div>

          <div className="flex gap-2">
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              placeholder="Type a message…"
              className="flex-1 px-4 py-3 bg-slate-700/50 border border-slate-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500 text-white placeholder-slate-400 text-sm"
            />
            <button
              onClick={handleSend}
              disabled={sending || !draft.trim()}
              className="bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 disabled:opacity-50 text-white rounded-lg px-4 transition"
            >
              {sending ? <Loader2 size={18} className="animate-spin" /> : <Send size={18} />}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
