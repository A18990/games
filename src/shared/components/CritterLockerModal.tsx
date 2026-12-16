import React from 'react';
import { Check, Coins, Lock, X } from 'lucide-react';
import { ACCESSORY_CATALOG, CRITTER_CAST } from '../critters/catalog';
import { sound } from '../sound';
import { unlockAndEquipAccessory, unlockCharacter } from '../storage';
import type { CritterSaveData } from '../types';
import { CritterSprite } from './CritterSprite';

interface CritterLockerModalProps {
  saveData: CritterSaveData;
  onUpdateSave: (next: CritterSaveData) => void;
  onClose: () => void;
}

export const CritterLockerModal: React.FC<CritterLockerModalProps> = ({
  saveData,
  onUpdateSave,
  onClose,
}) => {
  const handleCritterClick = (id: (typeof CRITTER_CAST)[number]['id'], cost: number) => {
    sound.unlockAudio();
    const wasUnlocked = saveData.unlockedCharacters.includes(id);
    const res = unlockCharacter(id, cost);
    if (res.ok) {
      sound.play(wasUnlocked ? 'pop' : 'fanfare');
      onUpdateSave(res.save);
    } else {
      sound.play('bump');
    }
  };

  const handleAccClick = (acc: (typeof ACCESSORY_CATALOG)[number]) => {
    sound.unlockAudio();
    const wasUnlocked = saveData.unlockedAccessories.includes(acc.id);
    const res = unlockAndEquipAccessory(acc.id, acc.slot, acc.cost);
    if (res.ok) {
      sound.play(wasUnlocked ? 'pop' : 'fanfare');
      onUpdateSave(res.save);
    } else {
      sound.play('bump');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#2B1E1A]/45 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="locker-title"
    >
      <div className="cartoon-card bg-[#FFFDF7] max-w-3xl w-full max-h-[88vh] overflow-y-auto p-5 sm:p-6">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div>
            <h2 id="locker-title" className="font-display text-2xl font-bold">
              Critter Wardrobe &amp; Cast
            </h2>
            <p className="text-xs sm:text-sm text-[#5C4D44]">
              Pick your favorite animal friend and dress them up with hats, scarves &amp; helmets!
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-mono tabular-nums font-bold text-sm text-[#B45309] inline-flex items-center gap-1.5">
              <Coins className="w-4 h-4 text-[#D97706]" />
              {saveData.coins}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl border-2 border-[#2B1E1A] bg-white hover:bg-[#F3EFE6] cursor-pointer"
              aria-label="Close wardrobe"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <h3 className="font-display text-lg font-bold mb-2.5">Playable Critters</h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          {CRITTER_CAST.map((c) => {
            const unlocked = saveData.unlockedCharacters.includes(c.id);
            const selected = saveData.selectedCharacter === c.id;
            const canAfford = saveData.coins >= c.cost;

            return (
              <button
                key={c.id}
                type="button"
                disabled={!unlocked && !canAfford}
                onClick={() => handleCritterClick(c.id, c.cost)}
                className={`cartoon-card-soft p-3 flex flex-col items-center text-center cursor-pointer ${
                  selected
                    ? 'bg-[#ECFDF5] ring-2 ring-[#10B981]'
                    : unlocked
                      ? 'bg-white hover:bg-[#FFFDF7]'
                      : canAfford
                        ? 'bg-[#FFFBEB]'
                        : 'bg-[#F5F2EB] opacity-75 cursor-not-allowed'
                }`}
              >
                <CritterSprite
                  characterId={c.id}
                  anim={selected ? 'happy' : 'idle'}
                  size={74}
                  accessories={selected ? saveData.equippedAccessories : undefined}
                />
                <div className="font-display font-bold text-base">{c.name}</div>
                <div className="text-xs text-[#6E5D53] mb-1">
                  {c.species} · {c.trait}
                </div>
                <div className="text-xs font-bold mt-auto">
                  {selected ? (
                    <span className="text-[#059669] inline-flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" /> Selected
                    </span>
                  ) : unlocked ? (
                    <span>Tap to Select</span>
                  ) : (
                    <span className="text-[#B45309] inline-flex items-center gap-1 font-mono tabular-nums">
                      <Lock className="w-3 h-3" /> {c.cost} Coins
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        <h3 className="font-display text-lg font-bold mb-2.5">Hats, Scarves &amp; Helmets (Cosmetic)</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {ACCESSORY_CATALOG.map((acc) => {
            const unlocked = saveData.unlockedAccessories.includes(acc.id);
            const equipped = saveData.equippedAccessories[acc.slot] === acc.id;
            const canAfford = saveData.coins >= acc.cost;

            return (
              <button
                key={acc.id}
                type="button"
                disabled={!unlocked && !canAfford}
                onClick={() => handleAccClick(acc)}
                className={`p-3 rounded-xl border-2 border-[#2B1E1A] text-left flex items-center justify-between gap-2 cursor-pointer ${
                  equipped
                    ? 'bg-[#E0F2FE] ring-2 ring-[#0EA5E9]'
                    : unlocked
                      ? 'bg-white hover:bg-[#F8F4EC]'
                      : canAfford
                        ? 'bg-[#FFFBEB]'
                        : 'bg-[#F3EFE6] opacity-70 cursor-not-allowed'
                }`}
              >
                <div>
                  <div className="font-bold text-sm">{acc.name}</div>
                  <div className="text-xs text-[#6E5D53] capitalize">{acc.slot}</div>
                </div>
                <span className="text-xs font-bold font-mono tabular-nums whitespace-nowrap">
                  {equipped ? 'Equipped' : unlocked ? 'Equip' : `${acc.cost}c`}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
