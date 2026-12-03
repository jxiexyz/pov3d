/**
 * CANONICAL MC IDENTITY: ALEX (YouTube POV Series Protagonist)
 *
 * Single source of truth for Alex's signature visual branding across every episode:
 *  - Charcoal-navy jacket sleeves with signature amber-orange + cream stripe piping
 *  - Iconic sky-blue analog wristwatch with orange second hand on left wrist
 *  - Consistent warm skin tone, ribbed cuff detailing, and speaker badge (`#38bdf8`)
 *  - Matching full-body 3D character definition for mirrors / CCTV / thumbnails
 */

export const ALEX_PROFILE = {
  id: 'alex',
  name: 'Alex',
  nameColor: '#38bdf8',
  badgeAccent: '#f97316',
  skinColor: 0xf7c598,
  sleeveColor: 0x262d42,
  sleeveShade: 0x1b2030,
  cuffColor: 0x1e2436,
  accentColor: 0xf97316,   // Signature warm amber-orange channel stripe
  pipingColor: 0xfef3c7,   // Crisp cream pinstripe next to orange accent
  watch: {
    enabled: true,
    strapColor: 0x1e2230,
    bezelColor: 0x64748b,
    dialColor: '#7dd3fc',
    dialHighlight: '#e0f2fe',
    secondHandColor: '#f97316',
  },
  phone: {
    caseColor: 0x1f2638,
    accentRing: 0xf97316,
  },
  look: {
    gender: 'male',
    body: 'teen',
    hair: 'short',
    hairColor: 0x261d19,
    skin: 0xf7c598,
    outfit: 'jacket',
    top: 0x262d42,
    inner: 0xf97316,
    bottom: 0x1e293b,
    shoes: 0x2563eb,
    shoeStyle: 'sneakers',
    accent: 0xfef3c7,
    accessories: ['watch'],
  },
};

/**
 * Resolves Alex's POV rig config with optional episode-specific overrides.
 */
export function getAlexPovConfig(overrides = {}) {
  const o = overrides && typeof overrides === 'object' ? overrides : {};
  return {
    sleeveColor: o.sleeveColor ?? ALEX_PROFILE.sleeveColor,
    cuffColor: o.cuffColor ?? ALEX_PROFILE.cuffColor,
    accentColor: o.accentColor ?? ALEX_PROFILE.accentColor,
    pipingColor: o.pipingColor ?? ALEX_PROFILE.pipingColor,
    skinColor: o.skinColor ?? ALEX_PROFILE.skinColor,
    watch: o.watch !== false,
    watchStyle: { ...ALEX_PROFILE.watch, ...(typeof o.watch === 'object' ? o.watch : {}) },
    phoneCaseColor: o.phoneCaseColor ?? ALEX_PROFILE.phone.caseColor,
    signatureStripe: o.signatureStripe !== false,
  };
}

/**
 * Returns a speaker badge descriptor for Alex (used by captions when `who: 'alex'`).
 */
export function getAlexSpeaker(overrides = {}) {
  return {
    id: ALEX_PROFILE.id,
    name: overrides.name || ALEX_PROFILE.name,
    nameColor: overrides.nameColor || ALEX_PROFILE.nameColor,
    isMC: true,
  };
}

/**
 * Returns a full 3D character definition for Alex (for mirrors, reflections, CCTV, or cameos).
 */
export function getAlexCharacterDef(overrides = {}) {
  return {
    id: ALEX_PROFILE.id,
    name: ALEX_PROFILE.name,
    nameColor: ALEX_PROFILE.nameColor,
    ...overrides,
    look: {
      ...ALEX_PROFILE.look,
      ...(overrides.look || {}),
    },
  };
}
