import { EMERGENCY_TEL_URL, type Messages } from '@doctorone/contracts';

/** Static line on every screen. It asks nothing and assesses nothing. */
export function Emergency({ t }: { t: Messages }) {
  return (
    <aside className="emergency" aria-label={t.emergencyLine}>
      <strong>{t.emergencyLine}</strong>
      <a href={EMERGENCY_TEL_URL}>{t.emergencyCall}</a>
    </aside>
  );
}
