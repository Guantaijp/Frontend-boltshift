/**
 * Background gradients for the profile card. Keys must match PROFILE_COVERS in the API,
 * except '' (Store theme), which is saved as "no choice" and follows the shop's brand colours.
 */
export const PROFILE_COVERS = [
  { key: '', label: 'Store theme', from: 'rgb(var(--brand-600))', to: 'rgb(var(--accent-300))' },
  { key: 'sky', label: 'Sky', from: '#93C5FD', to: '#EFF6FF' },
  { key: 'candy', label: 'Candy', from: '#FF7EC7', to: '#FFED46' },
  { key: 'periwinkle', label: 'Periwinkle', from: '#A6C0FE', to: '#EFF6FF' },
  { key: 'mint', label: 'Mint', from: '#84FAB0', to: '#ACCBEE' },
  { key: 'lime', label: 'Lime', from: '#96FBC4', to: '#F9F586' },
  { key: 'ocean', label: 'Ocean', from: '#89F7FE', to: '#66A6FF' },
  { key: 'sunset', label: 'Sunset', from: '#FFA8A8', to: '#FCFF00' },
  { key: 'lilac', label: 'Lilac', from: '#F5C8F5', to: '#DADDFA' },
] as const;

export type CoverKey = (typeof PROFILE_COVERS)[number]['key'];

/** Unknown or empty keys fall back to the store theme. */
export const coverOf = (key: string | null | undefined) =>
  PROFILE_COVERS.find((c) => c.key === (key ?? '')) ?? PROFILE_COVERS[0];

export const coverStyle = (key: string | null | undefined) => {
  const c = coverOf(key);
  return { backgroundImage: `linear-gradient(to top right, ${c.from}, ${c.to})` };
};
