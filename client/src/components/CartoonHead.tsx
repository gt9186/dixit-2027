import React from 'react';

interface CartoonHeadProps {
  name: string;
  accentColor: string;
  className?: string;
}

const FEMALE_NAMES = new Set([
  'mom', 'mum', 'mama', 'mommy', 'grandma', 'nana', 'aunt', 'auntie', 'sis', 'sister',
  'alice', 'amy', 'anna', 'anne', 'bella', 'chloe', 'claire', 'daisy', 'elena', 'ella',
  'emily', 'emma', 'eva', 'fiona', 'grace', 'hannah', 'iris', 'ivy', 'jane', 'jenny',
  'jessica', 'joy', 'julia', 'kate', 'katie', 'kelly', 'karen', 'laura', 'lily', 'linda',
  'lisa', 'lucy', 'maggie', 'maria', 'mary', 'may', 'maya', 'megan', 'mia', 'michelle',
  'molly', 'nancy', 'natalie', 'nicole', 'nina', 'olivia', 'rachel', 'rebecca', 'rose',
  'ruby', 'sally', 'sarah', 'sharon', 'sophia', 'sophie', 'stella', 'susan', 'tiffany',
  'tina', 'tracy', 'venus', 'vicky', 'vivian', 'wendy', 'winnie', 'zoe', 'zoey', 'cindy',
  'cathy', 'carol', 'annie', 'mandy', 'sandy', 'kathy', 'helen', 'angela', 'bonnie', 'connie',
]);

const MALE_NAMES = new Set([
  'dad', 'daddy', 'papa', 'grandpa', 'uncle', 'bro', 'brother',
  'adam', 'alan', 'albert', 'alex', 'andrew', 'andy', 'anthony', 'ben', 'bill', 'bob',
  'brian', 'bruce', 'carl', 'charles', 'charlie', 'chris', 'daniel', 'danny', 'dave',
  'david', 'dennis', 'derek', 'eddie', 'edward', 'eric', 'ethan', 'felix', 'frank',
  'gary', 'george', 'gordon', 'greg', 'henry', 'ivan', 'jack', 'jacob', 'james', 'jason',
  'jeff', 'jerry', 'jim', 'jimmy', 'joe', 'john', 'johnny', 'jonathan', 'joseph', 'josh',
  'justin', 'keith', 'ken', 'kenneth', 'kevin', 'kyle', 'larry', 'leo', 'liam', 'lucas',
  'luke', 'marcus', 'mark', 'martin', 'matt', 'matthew', 'max', 'michael', 'mike', 'nathan',
  'nick', 'noah', 'oliver', 'oscar', 'owen', 'patrick', 'paul', 'peter', 'phil', 'ray',
  'raymond', 'richard', 'rick', 'rob', 'robert', 'roger', 'ron', 'ryan', 'sam', 'scott',
  'sean', 'simon', 'stephen', 'steve', 'steven', 'thomas', 'tim', 'tom', 'tommy', 'tony',
  'victor', 'vincent', 'walter', 'wayne', 'william', 'wilson',
]);

function inferGender(name: string): 'female' | 'male' {
  const clean = name.trim().toLowerCase().split(/\s+/)[0] || '';
  if (FEMALE_NAMES.has(clean)) return 'female';
  if (MALE_NAMES.has(clean)) return 'male';
  if (/(a|ie|ey|y|elle|ine|ette|lyn|leen|ina|ia|ah)$/.test(clean) && !/(gary|tony|danny|jerry|jimmy|tommy|henry|larry|andy|ray|billy|bobby|timmy|kenneth)$/.test(clean)) {
    return 'female';
  }
  // Deterministic fallback from name hash
  let hash = 0;
  for (let i = 0; i < clean.length; i++) hash = (hash * 31 + clean.charCodeAt(i)) | 0;
  return Math.abs(hash) % 2 === 0 ? 'male' : 'female';
}

const SKIN_TONES = ['#FFE0C4', '#F7CFA8', '#E8B58A', '#D69E72'];
const HAIR_COLORS = ['#3A2820', '#5E3A24', '#8B5A2B', '#231D2B', '#B86B35'];

export const CartoonHead: React.FC<CartoonHeadProps> = ({
  name,
  accentColor,
  className = 'w-full h-full',
}) => {
  const gender = inferGender(name);
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 37 + name.charCodeAt(i)) | 0;
  const skin = SKIN_TONES[Math.abs(hash) % SKIN_TONES.length];
  const hair = HAIR_COLORS[Math.abs(hash >> 2) % HAIR_COLORS.length];

  return (
    <svg viewBox="0 0 100 100" className={className} aria-label={name}>
      {/* Soft pastel background */}
      <rect width="100" height="100" fill={`${accentColor}33`} />

      {/* Back hair for female */}
      {gender === 'female' && (
        <path
          d="M18 48 C16 24 32 12 50 12 C68 12 84 24 82 48 L86 84 C74 92 26 92 14 84 Z"
          fill={hair}
        />
      )}

      {/* Ears */}
      <circle cx="24" cy="54" r="7" fill={skin} />
      <circle cx="76" cy="54" r="7" fill={skin} />

      {/* Face */}
      <ellipse cx="50" cy="55" rx="26" ry="28" fill={skin} />

      {/* Front hair */}
      {gender === 'female' ? (
        <>
          <path
            d="M23 48 C24 25 36 16 50 16 C64 16 76 25 77 48 C68 38 58 34 50 36 C40 34 31 39 23 48 Z"
            fill={hair}
          />
          {/* Cute hair bow / clip */}
          <circle cx="72" cy="34" r="5.5" fill={accentColor} stroke="#FFFFFF" strokeWidth="1.8" />
        </>
      ) : (
        <path
          d="M23 50 C22 25 34 14 52 15 C68 16 78 26 77 50 C72 38 64 33 52 34 C40 35 30 39 23 50 Z"
          fill={hair}
        />
      )}

      {/* Expressive happy eyes */}
      <circle cx="40" cy="54" r="4" fill="#2B2142" />
      <circle cx="60" cy="54" r="4" fill="#2B2142" />
      <circle cx="41.4" cy="52.6" r="1.4" fill="#FFFFFF" />
      <circle cx="61.4" cy="52.6" r="1.4" fill="#FFFFFF" />

      {/* Rosy cheeks */}
      <ellipse cx="33" cy="62" rx="4.8" ry="2.8" fill="#FF8FA3" opacity="0.55" />
      <ellipse cx="67" cy="62" rx="4.8" ry="2.8" fill="#FF8FA3" opacity="0.55" />

      {/* Warm smile */}
      <path
        d="M41 66 Q50 75 59 66"
        fill="none"
        stroke="#2B2142"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
    </svg>
  );
};
