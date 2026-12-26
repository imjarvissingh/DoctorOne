/**
 * Static emergency line. It assesses nothing: no questions, no cut-offs, no triage.
 *
 * NOTE: this deliberately differs from the v0.3.1 documents in PR #1, which removed all
 * emergency text. 112 is India's national emergency response number (ERSS).
 */
export const EMERGENCY_NUMBER = '112';
export const EMERGENCY_TEL_URL = `tel:${EMERGENCY_NUMBER}`;
