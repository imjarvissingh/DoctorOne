import {
  colors,
  EMERGENCY_NUMBER,
  ListingReportSchema,
  messages,
  ProviderSearchSchema,
} from '../src';

function keys(value: object, prefix = ''): string[] {
  return Object.entries(value).flatMap(([k, v]) =>
    typeof v === 'string' ? [prefix + k] : keys(v as object, `${prefix}${k}.`),
  );
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
  const [hiL, loL] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hiL + 0.05) / (loL + 0.05);
}

describe('locales', () => {
  it('has the same non-empty keys in English and Hindi', () => {
    expect(keys(messages.hi)).toEqual(keys(messages.en));
    for (const locale of [messages.en, messages.hi]) {
      expect(JSON.stringify(locale)).not.toContain('""');
    }
  });

  it('names 112 in the emergency line of every locale', () => {
    for (const locale of Object.values(messages)) {
      expect(locale.emergencyLine).toContain(EMERGENCY_NUMBER);
    }
  });
});

describe('search contract', () => {
  it('defaults the page size and rejects unknown fields', () => {
    expect(ProviderSearchSchema.parse({}).limit).toBe(20);
    expect(ProviderSearchSchema.safeParse({ sponsored: true }).success).toBe(false);
    expect(ProviderSearchSchema.safeParse({ symptoms: ['cough'] }).success).toBe(false);
    expect(ProviderSearchSchema.safeParse({ limit: 500 }).success).toBe(false);
  });

  it('refuses a location without consent', () => {
    const location = { lat: 25.3, lng: 82.9, radiusKm: 10 };
    expect(ProviderSearchSchema.safeParse({ location }).success).toBe(false);
    expect(
      ProviderSearchSchema.safeParse({ location: { ...location, consent: true } }).success,
    ).toBe(true);
  });
});

describe('listing report contract', () => {
  it('takes a reason code and no free text', () => {
    const siteId = '00000000-0000-4000-8000-000000000001';
    expect(ListingReportSchema.safeParse({ siteId, reason: 'wrong_phone' }).success).toBe(true);
    expect(
      ListingReportSchema.safeParse({ siteId, reason: 'other', details: 'my name is x' }).success,
    ).toBe(false);
  });
});

describe('colour tokens', () => {
  it.each([
    ['text', 'background'],
    ['text', 'surface'],
    ['muted', 'surface'],
    ['primary', 'background'],
    ['onPrimary', 'primary'],
    ['onEmergency', 'emergency'],
    ['onNotice', 'notice'],
  ] as const)('%s on %s meets 4.5:1', (fg, bg) => {
    expect(contrast(colors[fg], colors[bg])).toBeGreaterThanOrEqual(4.5);
  });
});
