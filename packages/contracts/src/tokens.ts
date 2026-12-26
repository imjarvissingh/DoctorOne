/** Shared colours and spacing. Text/background pairs meet WCAG AA contrast (see tests). */
export const colors = {
  background: '#ffffff',
  surface: '#f4f7f8',
  text: '#14232b',
  muted: '#4a5a63',
  primary: '#0b5d75',
  onPrimary: '#ffffff',
  border: '#8a9aa2',
  emergency: '#9b1c1c',
  onEmergency: '#ffffff',
  notice: '#fff4d6',
  onNotice: '#4d3800',
} as const;

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;
