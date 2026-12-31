export interface GridDimensions {
  colsClass: string;
}

export function getGroupGridClass(participantCount: number): string {
  if (participantCount <= 1) return 'grid-cols-1';
  if (participantCount === 2) return 'grid-cols-1 sm:grid-cols-2';
  if (participantCount <= 4) return 'grid-cols-2';
  if (participantCount <= 6) return 'grid-cols-2 lg:grid-cols-3';
  return 'grid-cols-2 lg:grid-cols-4';
}
