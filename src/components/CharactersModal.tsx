import { Check, X } from 'lucide-react';
import { CHARACTERS } from '@/data/catalog';
import { useCityStore } from '@/store/useCityStore';

interface CharactersModalProps {
  onClose: () => void;
  onSelect: (id: string) => void;
}

export function CharactersModal({ onClose, onSelect }: CharactersModalProps) {
  const { selectedCharacterId, selectCharacter } = useCityStore();

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
      <div className="gta-glass w-full max-w-2xl rounded-2xl p-6">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-display text-3xl font-bold text-white">Select Character</h2>
          <button type="button" onClick={onClose} className="gta-btn flex h-9 w-9 items-center justify-center rounded-lg">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {CHARACTERS.map((ch) => {
            const active = selectedCharacterId === ch.id;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => {
                  selectCharacter(ch.id);
                  onSelect(ch.id);
                  onClose();
                }}
                className={`flex items-center justify-between rounded-xl border p-4 text-left transition ${
                  active ? 'border-amber-400 bg-amber-400/15' : 'border-white/15 bg-slate-900/70 hover:border-sky-400/60'
                }`}
              >
                <div className="flex items-center gap-3.5">
                  <div
                    className="flex h-12 w-12 items-center justify-center rounded-xl border-2 border-white/50 text-lg font-bold"
                    style={{ background: ch.shirtColor }}
                  >
                    {ch.name[0]}
                  </div>
                  <div>
                    <h3 className="font-display text-xl font-bold text-white">{ch.name}</h3>
                    <p className="text-xs text-slate-400">{ch.role}</p>
                  </div>
                </div>
                {active && <Check className="h-5 w-5 text-amber-400" />}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
