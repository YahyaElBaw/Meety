export type ScreenShareQuality = 'text' | 'video';

export interface Phase0TokenRequest {
  roomName: string;
  identity: string;
  password: string;
}

export interface Phase0TokenResponse {
  token: string;
  url?: string;
}
