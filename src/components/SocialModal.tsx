import { useState } from 'react';
import { Heart, MessageCircle, Sparkles, X } from 'lucide-react';
import { FemaleNpcProfile } from '@/types/world';
import { evaluateSocialChoice, SOCIAL_CHOICES, SocialChoiceDef, stageFromPoints } from '@/data/socialCatalog';
import { useCityStore } from '@/store/useCityStore';

interface SocialModalProps {
  npc: FemaleNpcProfile;
  onClose: () => void;
}

export function SocialModal({ npc, onClose }: SocialModalProps) {
  const rel = useCityStore((s) => s.relationships?.[npc.id]);
  const recordSocial = useCityStore((s) => s.recordSocial);
  const points = rel?.points ?? 0;
  const stage = rel?.stage ?? 'Stranger';

  const [npcReply, setNpcReply] = useState(npc.greeting);
  const [lastPlayerLine, setLastPlayerLine] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<'accepted' | 'declined' | 'neutral'>('neutral');

  const handleChoice = (choice: SocialChoiceDef) => {
    if (choice.id === 'end') {
      onClose();
      return;
    }
    const res = evaluateSocialChoice(npc, choice, points);
    setLastPlayerLine(choice.playerLine);
    setNpcReply(res.reply);
    setFeedback(res.accepted ? 'accepted' : 'declined');
    const nextPts = Math.max(0, Math.min(100, points + res.delta));
    recordSocial(npc.id, res.delta, stageFromPoints(nextPts), res.accepted ? 'accepted' : 'declined');
  };

  const badgeCol =
    stage === 'Romantic Interest'
      ? 'border-pink-400/70 bg-pink-500/20 text-pink-200'
      : stage === 'Close Friend' || stage === 'Friend'
        ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
        : 'border-sky-400/50 bg-sky-500/20 text-sky-200';

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-slate-950/45 p-4 backdrop-blur-[2px] sm:items-center">
      <div className="gta-glass w-full max-w-xl rounded-2xl border border-pink-300/35 p-5 shadow-2xl">
        {/* Header Profile */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-3xl font-bold text-white">
                {npc.name} <span className="text-lg font-semibold text-slate-400">({npc.age})</span>
              </h2>
              <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${badgeCol}`}>
                <Heart className="mr-1 inline h-3 w-3" />
                {stage}
              </span>
            </div>
            <p className="mt-0.5 text-xs font-semibold text-sky-300">
              {npc.role} • {npc.personality} • <span className="text-amber-200">{npc.outfitLabel}</span>
            </p>
            <p className="mt-1 text-[11px] text-slate-300">{npc.bio}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="gta-btn flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
            title="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Relationship Progress Bar */}
        <div className="mt-3">
          <div className="mb-1 flex justify-between text-[10px] font-bold uppercase tracking-wider text-slate-300">
            <span>Rapport / Trust</span>
            <span>{points} / 100</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-400 via-emerald-400 to-pink-400 transition-all duration-300"
              style={{ width: `${points}%` }}
            />
          </div>
        </div>

        {/* Dialogue Exchange */}
        <div className="mt-4 space-y-2">
          {lastPlayerLine && (
            <div className="ml-auto max-w-[85%] rounded-xl rounded-br-sm border border-sky-400/35 bg-sky-500/20 px-3.5 py-2 text-xs text-sky-100">
              <strong className="text-[10px] uppercase text-sky-300">You: </strong>
              {lastPlayerLine}
            </div>
          )}
          <div
            className={`max-w-[90%] rounded-xl rounded-bl-sm border px-3.5 py-2.5 text-sm leading-snug ${
              feedback === 'accepted'
                ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-50'
                : feedback === 'declined'
                  ? 'border-amber-400/50 bg-amber-500/15 text-amber-50'
                  : 'border-white/15 bg-slate-900/75 text-slate-100'
            }`}
          >
            <div className="mb-0.5 flex items-center gap-1.5 text-[10px] font-bold uppercase text-pink-300">
              <MessageCircle className="h-3 w-3" /> {npc.name}
            </div>
            “{npcReply}”
          </div>
        </div>

        {/* Respectful Consensual Interaction Choices */}
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {SOCIAL_CHOICES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => handleChoice(c)}
              className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left text-xs font-bold transition ${
                c.category === 'exit'
                  ? 'border-white/15 bg-slate-800/80 text-slate-300 hover:bg-slate-700 sm:col-span-2 justify-center'
                  : c.category === 'charm'
                    ? 'border-pink-400/40 bg-pink-500/15 text-pink-100 hover:bg-pink-500/30'
                    : c.category === 'activity'
                      ? 'border-amber-300/35 bg-amber-400/10 text-amber-100 hover:bg-amber-400/20'
                      : 'border-sky-400/35 bg-sky-500/10 text-sky-100 hover:bg-sky-500/25'
              }`}
            >
              <span className="flex items-center gap-1.5">
                {c.category === 'charm' && <Sparkles className="h-3.5 w-3.5 text-pink-300" />}
                {c.label}
              </span>
              {c.minPoints > 0 && points < c.minPoints && (
                <span className="text-[10px] font-normal text-slate-400">Friendly+</span>
              )}
            </button>
          ))}
        </div>
        <p className="mt-2 text-center text-[10px] text-slate-400">
          Consensual, respectful social system • Progress saves automatically.
        </p>
      </div>
    </div>
  );
}
