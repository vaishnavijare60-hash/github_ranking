import { useState } from 'react';
import { X } from 'lucide-react';
import { CURSOR_PALETTE, sanitizeDisplayName, type VisitorIdentity } from '../visitor';

interface VisitorPromptProps {
  visitor: VisitorIdentity;
  onSave: (next: VisitorIdentity) => void;
  onClose: () => void;
}

/**
 * Lightweight, non-blocking floating card asking first-time visitors (or users
 * editing their badge) for a display name and cursor color, with a one-click
 * "Continue as Guest" option. Never introduces fake authentication.
 */
export function VisitorPrompt({ visitor, onSave, onClose }: VisitorPromptProps) {
  const [nameInput, setNameInput] = useState(visitor.name === 'Guest' ? '' : visitor.name);
  const [selectedColor, setSelectedColor] = useState(visitor.color);

  const activePalette =
    CURSOR_PALETTE.find((p) => p.bg.toLowerCase() === selectedColor.toLowerCase()) || CURSOR_PALETTE[0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      ...visitor,
      name: sanitizeDisplayName(nameInput),
      color: activePalette.bg,
      textColor: activePalette.text,
      hasChosen: true,
    });
  };

  const handleGuest = () => {
    onSave({
      ...visitor,
      name: 'Guest',
      color: activePalette.bg,
      textColor: activePalette.text,
      hasChosen: true,
    });
  };

  return (
    <div
      className="animate-fade-in fixed bottom-4 right-4 z-[9990] w-[calc(100vw-2rem)] max-w-[330px] rounded-xl border border-merit-border-strong bg-merit-surface p-4 shadow-panel"
      role="dialog"
      aria-label="Personalize your cursor"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-[13.5px] font-bold text-merit-text">Personalize your cursor</h2>
          <p className="mt-0.5 text-[11.5px] text-merit-subtle">
            Set a display name for your live cursor label, or continue as Guest.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded p-1 text-merit-subtle transition-colors hover:bg-merit-hover hover:text-merit-text"
          aria-label="Dismiss cursor prompt"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="mt-3 space-y-3">
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={nameInput}
            maxLength={24}
            onChange={(e) => setNameInput(e.target.value)}
            placeholder="Your display name..."
            className="h-9 flex-1 rounded-md border border-merit-border bg-merit-bg px-3 text-[12.5px] text-merit-text placeholder:text-merit-subtle focus:border-merit-accent focus:outline-none"
          />
          <span
            className="shrink-0 rounded-full border border-white/20 px-2.5 py-1 text-[11px] font-bold"
            style={{ backgroundColor: activePalette.bg, color: activePalette.text }}
          >
            {sanitizeDisplayName(nameInput)}
          </span>
        </div>

        {/* Distinct color swatches */}
        <div className="flex items-center justify-between gap-1.5">
          {CURSOR_PALETTE.map((swatch) => {
            const active = swatch.bg.toLowerCase() === activePalette.bg.toLowerCase();
            return (
              <button
                key={swatch.bg}
                type="button"
                onClick={() => setSelectedColor(swatch.bg)}
                title={swatch.label}
                aria-label={`Select ${swatch.label} cursor color`}
                className={`h-6 w-6 rounded-full transition-transform hover:scale-110 ${
                  active ? 'ring-2 ring-white ring-offset-2 ring-offset-merit-surface' : ''
                }`}
                style={{ backgroundColor: swatch.bg }}
              />
            );
          })}
        </div>

        <div className="flex items-center gap-2 pt-0.5">
          <button
            type="submit"
            className="h-8 flex-1 rounded-md bg-merit-accent px-3 text-[12px] font-bold text-white transition-colors hover:bg-merit-accent-hover"
          >
            Save name
          </button>
          <button
            type="button"
            onClick={handleGuest}
            className="h-8 rounded-md border border-merit-border bg-merit-bg px-3 text-[12px] font-medium text-merit-muted transition-colors hover:bg-merit-hover hover:text-merit-text"
          >
            Continue as Guest
          </button>
        </div>
      </form>
    </div>
  );
}
