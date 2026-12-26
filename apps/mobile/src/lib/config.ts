/** Address of the API. Set EXPO_PUBLIC_API_URL when building; release builds must use HTTPS. */
export function apiUrl(): string {
  const url = process.env.EXPO_PUBLIC_API_URL ?? 'http://10.0.2.2:3001';
  if (!__DEV__ && !url.startsWith('https://')) {
    throw new Error('Release builds need an https:// API address.');
  }
  return url;
}
