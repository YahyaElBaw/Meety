export type PersonId = 'lina' | 'omar' | 'sami' | 'maya';

interface PersonSpec {
  id: PersonId;
  name: string;
  bg: string;
  skin: string;
  shirt: string;
  hair: string;
  glasses?: boolean;
  beard?: boolean;
  hairStyle: 'long' | 'short' | 'curly' | 'bun';
}

export const PEOPLE: Record<PersonId, PersonSpec> = {
  lina: {
    id: 'lina',
    name: 'Lina',
    bg: '#1D274A',
    skin: '#F0C09E',
    shirt: '#2B4BF2',
    hair: '#221C35',
    hairStyle: 'long',
  },
  omar: {
    id: 'omar',
    name: 'Omar',
    bg: '#202B52',
    skin: '#C68863',
    shirt: '#17A673',
    hair: '#14182B',
    glasses: true,
    beard: true,
    hairStyle: 'short',
  },
  sami: {
    id: 'sami',
    name: 'Sami',
    bg: '#1A2344',
    skin: '#E5B28A',
    shirt: '#4A5D9E',
    hair: '#4A4E69',
    hairStyle: 'curly',
  },
  maya: {
    id: 'maya',
    name: 'Maya',
    bg: '#222D54',
    skin: '#8D583E',
    shirt: '#3D5BFF',
    hair: '#161A2E',
    hairStyle: 'bun',
  },
};

export function PersonPortrait({ person }: { person: PersonId }) {
  const p = PEOPLE[person];
  return (
    <svg
      viewBox="0 0 120 96"
      aria-hidden="true"
      className="h-full w-full max-w-[128px]"
    >
      {/* Shoulders */}
      <path d="M22 96c0-18 17-30 38-30s38 12 38 30H22Z" fill={p.shirt} />
      {/* Neck */}
      <rect x="52" y="54" width="16" height="16" rx="8" fill={p.skin} />

      {/* Hair back */}
      {p.hairStyle === 'long' ? (
        <path
          d="M36 42c0-15 10-24 24-24s24 9 24 24v26H36V42Z"
          fill={p.hair}
        />
      ) : p.hairStyle === 'bun' ? (
        <>
          <circle cx="60" cy="17" r="9" fill={p.hair} />
          <circle cx="60" cy="38" r="20" fill={p.hair} />
        </>
      ) : p.hairStyle === 'curly' ? (
        <>
          <circle cx="44" cy="31" r="10" fill={p.hair} />
          <circle cx="76" cy="31" r="10" fill={p.hair} />
          <circle cx="60" cy="24" r="13" fill={p.hair} />
        </>
      ) : (
        <circle cx="60" cy="36" r="19" fill={p.hair} />
      )}

      {/* Face */}
      <circle cx="60" cy="41" r="16.5" fill={p.skin} />

      {/* Hair front */}
      {p.hairStyle === 'long' ? (
        <path
          d="M43 38c3-11 15-16 26-12 5 2 8 6 9 11-5-4-11-6-18-6-7 0-12 2-17 7Z"
          fill={p.hair}
        />
      ) : p.hairStyle === 'short' ? (
        <path
          d="M44 35c2-9 11-14 20-12 6 1 10 5 12 10-6-3-11-4-17-4-5 0-10 2-15 6Z"
          fill={p.hair}
        />
      ) : p.hairStyle === 'bun' ? (
        <path
          d="M43.5 36c3-9 11-13 16.5-13s13.5 4 16.5 13c-5-4-10-5-16.5-5s-11.5 1-16.5 5Z"
          fill={p.hair}
        />
      ) : (
        <path
          d="M44 35c4-8 11-11 16-11s12 3 16 11c-5-3-10-4-16-4s-11 1-16 4Z"
          fill={p.hair}
        />
      )}

      {/* Beard */}
      {p.beard ? (
        <path
          d="M45 45c2 9 8 13 15 13s13-4 15-13c-3 4-9 6-15 6s-12-2-15-6Z"
          fill={p.hair}
          opacity="0.85"
        />
      ) : null}

      {/* Eyes */}
      <circle cx="53.5" cy="41" r="1.7" fill="#131A33" />
      <circle cx="66.5" cy="41" r="1.7" fill="#131A33" />

      {/* Glasses */}
      {p.glasses ? (
        <g stroke="#131A33" strokeWidth="1.6" fill="none">
          <rect x="47.5" y="37.5" width="10" height="7" rx="2.5" />
          <rect x="62.5" y="37.5" width="10" height="7" rx="2.5" />
          <line x1="57.5" y1="41" x2="62.5" y2="41" />
        </g>
      ) : null}

      {/* Smile */}
      <path
        d="M55 48c3 2.3 7 2.3 10 0"
        stroke="#131A33"
        strokeWidth="1.9"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}
