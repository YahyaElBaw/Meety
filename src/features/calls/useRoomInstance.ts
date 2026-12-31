import { useEffect, useRef, useState } from 'react';
import { Room } from 'livekit-client';
import {
  buildRoomOptions,
  type MediaQualityPreferences,
} from '../../core/media/quality';

export function useRoomInstance(
  callKey: string,
  prefs: MediaQualityPreferences,
): Room {
  const roomRef = useRef<{ key: string; room: Room } | null>(null);
  if (!roomRef.current || roomRef.current.key !== callKey) {
    roomRef.current = {
      key: callKey,
      room: new Room(buildRoomOptions(prefs)),
    };
  }

  const [room, setRoom] = useState<Room>(() => roomRef.current!.room);

  useEffect(() => {
    const activeRoom = roomRef.current!.room;
    setRoom(activeRoom);

    return () => {
      // Stop and detach all local tracks on leave / unmount
      for (const pub of activeRoom.localParticipant.trackPublications.values()) {
        pub.track?.stop();
      }
      void activeRoom.disconnect(true);
    };
  }, [callKey]);

  return room;
}
