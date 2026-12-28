import { useState } from 'react';
import { Check, X } from 'lucide-react';
import { CHARACTERS, getCharacterById } from '@/data/catalog';
import { useCityStore } from '@/store/useCityStore';
import { CharacterPreview3D } from '@/components/CharacterPreview3D';

interface CharactersModalProps {
  onClose: () => void;
  onSelect: (id: string) => void;
}

export function CharactersModal({ onClose, onSelect }: CharactersModalProps) {
  const { selectedCharacterId, selectCharacter } = useCityStore();
  const [previewId, setPreviewId] = useState(selectedCharacterId);
  const preview = getCharacterById(previewId);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div className="gta-glass max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#48D8FF]/30 p-6">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="font-display text-3xl font-bold text-white">Character Studio</h2>
            <p className="text-xs text-[#A9B8CC]">Drag the 3D preview to rotate 360° and inspect full-body anatomy.</p>
          </div>
          <button type="button" onClick={onClose} className="gta-btn flex h-9 w-9 items-center justify-center rounded-lg">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid gap-5 md:grid-cols-[270px_1fr]">
          {/* Live 3D Character Studio Turntable */}
          <div className="flex flex-col gap-2.5">
            <CharacterPreview3D characterId={previewId} />
            <div className="rounded-xl border border-white/10 bg-[#091629]/80 px-3.5 py-2.5">
              <h3 className="font-display text-2xl font-bold text-white">{preview.name}</h3>
              <p className="text-xs font-semibold text-[#48D8FF]">{preview.role}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                selectCharacter(previewId);
                onSelect(previewId);
                onClose();
              }}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#287BFF] via-[#48D8FF] to-[#00C875] py-2.5 font-display text-lg font-bold text-[#071426] shadow-lg transition hover:brightness-110"
            >
              <Check className="h-4 w-4" /> SELECT {preview.name.toUpperCase()}
            </button>
          </div>

          {/* Character Cards */}
          <div className="grid content-start gap-2.5 sm:grid-cols-2">
            {CHARACTERS.map((ch) => {
              const active = previewId === ch.id;
              const equipped = selectedCharacterId === ch.id;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => setPreviewId(ch.id)}
                  className={`flex items-center justify-between rounded-xl border p-3.5 text-left transition ${
                    active
                      ? 'border-[#48D8FF] bg-[#48D8FF]/15 shadow-[0_0_16px_rgba(72,216,255,0.2)]'
                      : 'border-white/15 bg-slate-900/70 hover:border-[#48D8FF]/55'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="flex h-11 w-11 items-center justify-center rounded-xl border-2 border-white/50 text-base font-bold text-white"
                      style={{ background: ch.shirtColor }}
                    >
                      {ch.name[0]}
                    </div>
                    <div>
                      <h4 className="font-display text-xl font-bold text-white">{ch.name}</h4>
                      <p className="text-[11px] text-[#A9B8CC]">{ch.role}</p>
                    </div>
                  </div>
                  {equipped && <Check className="h-4 w-4 text-[#00C875]" />}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
