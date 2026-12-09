import { STUDY_SCENES, getSceneForSound } from '../lib/scenes.ts';
import type { AmbientSoundType } from '../types/nori.ts';

interface SceneBackdropProps {
  activeSound: AmbientSoundType;
}

export function SceneBackdrop({ activeSound }: SceneBackdropProps) {
  const activeScene = getSceneForSound(activeSound);

  return (
    <div
      className="fixed inset-0 z-0 pointer-events-none overflow-hidden transition-colors duration-700"
      style={{ backgroundColor: activeScene.isDarkScene ? '#111412' : '#FAF8F5' }}
      aria-hidden="true"
    >
      {/* Pre-render scenic layers so switching sounds crossfades smoothly */}
      {STUDY_SCENES.filter((s) => s.imagePath !== null).map((scene) => {
        const isCurrent = scene.sound === activeSound;
        return (
          <img
            key={scene.sound}
            src={scene.imagePath ?? undefined}
            alt=""
            className={`absolute inset-0 w-full h-full object-cover transition-all duration-700 ease-out ${
              isCurrent ? 'opacity-100 nori-animate-ken-burns' : 'opacity-0 scale-105'
            }`}
          />
        );
      })}

      {/* Atmospheric gradient scrim for crisp typography */}
      <div
        className="absolute inset-0 transition-all duration-700"
        style={{ background: activeScene.tintGradient }}
      />
    </div>
  );
}
