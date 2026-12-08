// AI opponents and the species portrait each one uses. Names are original; species are
// from the setting. Avatars are looked up by name, so game engines stay untouched.

export type Species = 'twilek' | 'trandoshan' | 'bothan' | 'duros' | 'ithorian' | 'rodian' | 'zabrak' | 'gran';

export const SPECIES_LABEL: Record<Species, string> = {
  twilek: "Twi'lek",
  trandoshan: 'Trandoshan',
  bothan: 'Bothan',
  duros: 'Duros',
  ithorian: 'Ithorian',
  rodian: 'Rodian',
  zabrak: 'Zabrak',
  gran: 'Gran',
};

export const SPECIES_PALETTE: Record<Species, { skin: string; shade: string; eye: string; bg: string; cloth: string; trim: string }> = {
  twilek: { skin: '#4fb6a8', shade: '#23675e', eye: '#0d1117', bg: '#1f4d55', cloth: '#5a2e4a', trim: '#e0a3c8' },
  trandoshan: { skin: '#7f9440', shade: '#46561c', eye: '#f2a516', bg: '#3a4420', cloth: '#5b4a33', trim: '#c9b27a' },
  bothan: { skin: '#b98a55', shade: '#6b4a26', eye: '#0d1117', bg: '#4a3520', cloth: '#2e4060', trim: '#9fc0e8' },
  duros: { skin: '#5b86b8', shade: '#2f4c70', eye: '#d63b2f', bg: '#1d3350', cloth: '#3b3b44', trim: '#b8b8c8' },
  ithorian: { skin: '#9a7650', shade: '#5a4026', eye: '#1a120a', bg: '#3e3022', cloth: '#4a5a34', trim: '#c4d08a' },
  rodian: { skin: '#4c9a4e', shade: '#245626', eye: '#141c3a', bg: '#1d4024', cloth: '#6a3a26', trim: '#e3a16b' },
  zabrak: { skin: '#c98c5e', shade: '#5a2a18', eye: '#e8b33a', bg: '#4a2418', cloth: '#22262e', trim: '#d4554a' },
  gran: { skin: '#a88a6a', shade: '#5e4630', eye: '#0d1117', bg: '#40342a', cloth: '#3a5058', trim: '#8fd0d8' },
};

export interface AIOpponent { name: string; species: Species }

/** Sabacc table seats, in seating order. */
export const SABACC_OPPONENTS: AIOpponent[] = [
  { name: 'Vexa Toll', species: 'twilek' },
  { name: 'Ssorga Kesh', species: 'trandoshan' },
  { name: "Brel'ya Kos", species: 'bothan' },
  { name: 'Ilo Venn', species: 'duros' },
  { name: 'Oobar Thrumm', species: 'ithorian' },
];

/** Species for the Pazaak rank opponents (names live in setup/ranks.ts). */
const BY_NAME = new Map<string, Species>([
  ...SABACC_OPPONENTS.map(o => [o.name, o.species] as const),
  ['Padawan Tal', 'rodian'],
  ['Knight Varro', 'zabrak'],
  ['Master Okeda', 'gran'],
]);

/** Species portrait for an AI's display name, if it has one. */
export const speciesFor = (name: string): Species | undefined => BY_NAME.get(name);
