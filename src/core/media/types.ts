export type CameraQualityProfile = 'saver' | 'auto' | 'fullhd';
export type SoundMode = 'standard' | 'original';
export type ScreenShareMode = 'text' | 'video';

export interface MediaQualityPreferences {
  cameraProfile: CameraQualityProfile;
  soundMode: SoundMode;
  reduceBackgroundNoise: boolean;
  screenShareMode: ScreenShareMode;
  useVp9ScreenShare: boolean;
  isMobile: boolean;
  participantCount: number;
}

export const DEFAULT_MEDIA_PREFERENCES: MediaQualityPreferences = {
  cameraProfile: 'auto',
  soundMode: 'standard',
  reduceBackgroundNoise: true,
  screenShareMode: 'text',
  useVp9ScreenShare: false,
  isMobile: false,
  participantCount: 2,
};
