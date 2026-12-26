export const text = (form: FormData, name: string): string => String(form.get(name) ?? '').trim();
export const optional = (form: FormData, name: string): string | undefined =>
  text(form, name) || undefined;
export const locale = (form: FormData): 'en' | 'hi' => (text(form, 'locale') === 'hi' ? 'hi' : 'en');
