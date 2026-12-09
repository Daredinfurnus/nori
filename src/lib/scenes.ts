import type { AmbientSoundType } from '../types/nori.ts';

export interface StudyScene {
  sound: AmbientSoundType;
  placeName: string;
  soundLabel: string;
  ambientPrompt: string;
  imagePath: string | null;
  isDarkScene: boolean;
  tintGradient: string;
}

export const STUDY_SCENES: StudyScene[] = [
  {
    sound: 'off',
    placeName: 'Sunlit Desk',
    soundLabel: 'Quiet',
    ambientPrompt: 'quiet daylight · no audio',
    imagePath: null,
    isDarkScene: false,
    tintGradient:
      'radial-gradient(circle at 20% 15%, rgba(124,154,130,0.14), transparent 55%), radial-gradient(circle at 82% 80%, rgba(224,142,121,0.12), transparent 52%)',
  },
  {
    sound: 'rain',
    placeName: 'Tokyo Rain',
    soundLabel: 'Soft Rain',
    ambientPrompt: 'until the rain lets up',
    imagePath: '/scenes/rain.jpg',
    isDarkScene: true,
    tintGradient:
      'linear-gradient(180deg, rgba(12,16,18,0.52) 0%, rgba(14,18,17,0.44) 45%, rgba(10,12,11,0.72) 100%)',
  },
  {
    sound: 'brown',
    placeName: 'Bookstore 3 AM',
    soundLabel: 'Brown Noise',
    ambientPrompt: 'before the city wakes',
    imagePath: '/scenes/brown.jpg',
    isDarkScene: true,
    tintGradient:
      'linear-gradient(180deg, rgba(16,13,10,0.52) 0%, rgba(18,14,11,0.45) 45%, rgba(12,10,8,0.74) 100%)',
  },
  {
    sound: 'fireplace',
    placeName: 'Cabin Hearth',
    soundLabel: 'Fireplace',
    ambientPrompt: 'while the embers glow',
    imagePath: '/scenes/fireplace.jpg',
    isDarkScene: true,
    tintGradient:
      'linear-gradient(180deg, rgba(18,12,9,0.52) 0%, rgba(20,14,10,0.42) 45%, rgba(12,9,7,0.74) 100%)',
  },
  {
    sound: 'lofi_pad',
    placeName: 'Night Train',
    soundLabel: 'Warm Pad',
    ambientPrompt: 'until the next station',
    imagePath: '/scenes/lofi_pad.jpg',
    isDarkScene: true,
    tintGradient:
      'linear-gradient(180deg, rgba(14,15,20,0.54) 0%, rgba(15,17,22,0.44) 45%, rgba(10,11,15,0.74) 100%)',
  },
  {
    sound: 'alpha_focus',
    placeName: 'Observatory',
    soundLabel: 'Alpha 10Hz',
    ambientPrompt: 'under quiet midnight skies',
    imagePath: '/scenes/alpha_focus.jpg',
    isDarkScene: true,
    tintGradient:
      'linear-gradient(180deg, rgba(10,15,22,0.54) 0%, rgba(12,18,24,0.42) 45%, rgba(9,13,18,0.74) 100%)',
  },
  {
    sound: 'cafe',
    placeName: 'Corner Café',
    soundLabel: 'Quiet Café',
    ambientPrompt: 'last cup of the evening',
    imagePath: '/scenes/cafe.jpg',
    isDarkScene: true,
    tintGradient:
      'linear-gradient(180deg, rgba(17,13,10,0.52) 0%, rgba(19,15,11,0.42) 45%, rgba(12,10,8,0.74) 100%)',
  },
];

export function getSceneForSound(sound: AmbientSoundType): StudyScene {
  return STUDY_SCENES.find((s) => s.sound === sound) ?? STUDY_SCENES[0];
}
