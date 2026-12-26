import { messages } from '@doctorone/contracts';
import { fireEvent, render, screen } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';
import { Linking } from 'react-native';
import { SiteDetails } from '../src/components/SiteDetails';
import { Emergency } from '../src/components/ui';
import { tokenStore } from '../src/lib/tokenStore';

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(() => Promise.resolve()),
}));

describe('emergency line', () => {
  it.each(['en', 'hi'] as const)('dials 112 in %s', async (locale) => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await render(<Emergency t={messages[locale]} />);
    await fireEvent.press(screen.getByRole('button'));
    expect(open).toHaveBeenCalledWith('tel:112');
  });
});

describe('listing', () => {
  it('labels an unverified record with its source and date', async () => {
    await render(
      <SiteDetails
        locale="en"
        t={messages.en}
        site={{
          siteId: '00000000-0000-4000-8000-000000000001',
          name: { en: 'S', hi: 'S' },
          address: { en: 'Sample Road', hi: 'Sample Road' },
          city: { code: 'x', name: { en: 'X', hi: 'X' } },
          government: false,
          phone: null,
          specialties: [],
          treatments: [],
          verification: 'unverified',
          lastVerifiedAt: null,
          source: { name: 'Sample directory', asOf: '2026-11-26' },
          availability: 'not_confirmed',
        }}
      />,
    );
    expect(
      screen.getByText(/Not verified by DoctorOne.*Sample directory.*2026-11-26/),
    ).toBeTruthy();
    expect(screen.queryByText(/Details checked on/)).toBeNull();
  });
});

describe('token storage', () => {
  it('asks for sign-in again instead of falling back when secure storage fails', async () => {
    jest.mocked(SecureStore.setItemAsync).mockRejectedValueOnce(new Error('keystore'));
    expect(await tokenStore.write('t')).toBe(false);
    expect(SecureStore.deleteItemAsync).toHaveBeenCalled();
    jest.mocked(SecureStore.getItemAsync).mockRejectedValueOnce(new Error('keystore'));
    expect(await tokenStore.read()).toBeNull();
  });
});
