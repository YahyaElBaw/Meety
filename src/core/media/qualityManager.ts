import type { CameraQualityProfile } from './types';

export interface QualitySample {
  rttMs: number | null;
  packetLossPct: number | null;
  jitterMs?: number | null;
  fps?: number | null;
  freezes?: number;
  qualityLimitationReason?: 'none' | 'cpu' | 'bandwidth' | 'other';
}

export interface QualityAction {
  cameraProfile: CameraQualityProfile;
  pauseNonSpeakerVideos: boolean;
  proposeAudioOnly: boolean;
  disableBlur: boolean;
  lowerFps: boolean;
}

const PROFILE_ORDER: CameraQualityProfile[] = ['saver', 'auto', 'fullhd'];

export class QualityManager {
  private badSeconds = 0;
  private stableSeconds = 0;
  private cpuBadSeconds = 0;
  private currentProfile: CameraQualityProfile;
  private pauseNonSpeakerVideos = false;
  private proposeAudioOnly = false;
  private disableBlur = false;
  private lowerFps = false;

  constructor(initialProfile: CameraQualityProfile = 'auto') {
    this.currentProfile = initialProfile;
  }

  evaluate(sample: QualitySample, stepSeconds = 2): QualityAction {
    const isNetworkBad =
      (sample.packetLossPct !== null && sample.packetLossPct > 5) ||
      (sample.rttMs !== null && sample.rttMs > 300);

    const isCpuLimited = sample.qualityLimitationReason === 'cpu';

    if (isCpuLimited) {
      this.cpuBadSeconds += stepSeconds;
      if (this.cpuBadSeconds >= 4) {
        if (!this.disableBlur) {
          this.disableBlur = true;
        } else if (!this.lowerFps) {
          this.lowerFps = true;
        } else {
          this.stepDownProfile();
        }
        this.cpuBadSeconds = 0;
      }
    } else {
      this.cpuBadSeconds = 0;
    }

    if (isNetworkBad) {
      this.badSeconds += stepSeconds;
      this.stableSeconds = 0;

      if (this.badSeconds >= 26) {
        this.proposeAudioOnly = true;
      } else if (this.badSeconds >= 16) {
        this.pauseNonSpeakerVideos = true;
      } else if (this.badSeconds >= 6) {
        this.stepDownProfile();
      }
    } else {
      this.badSeconds = 0;
      this.stableSeconds += stepSeconds;

      // Recover one level at a time after 20 stable seconds
      if (this.stableSeconds >= 20) {
        if (this.proposeAudioOnly) {
          this.proposeAudioOnly = false;
        } else if (this.pauseNonSpeakerVideos) {
          this.pauseNonSpeakerVideos = false;
        } else if (this.lowerFps) {
          this.lowerFps = false;
        } else {
          this.stepUpProfile();
        }
        this.stableSeconds = 0;
      }
    }

    return {
      cameraProfile: this.currentProfile,
      pauseNonSpeakerVideos: this.pauseNonSpeakerVideos,
      proposeAudioOnly: this.proposeAudioOnly,
      disableBlur: this.disableBlur,
      lowerFps: this.lowerFps,
    };
  }

  private stepDownProfile() {
    const idx = PROFILE_ORDER.indexOf(this.currentProfile);
    if (idx > 0) {
      this.currentProfile = PROFILE_ORDER[idx - 1];
    }
  }

  private stepUpProfile() {
    const idx = PROFILE_ORDER.indexOf(this.currentProfile);
    if (idx >= 0 && idx < PROFILE_ORDER.length - 1) {
      this.currentProfile = PROFILE_ORDER[idx + 1];
    }
  }
}
