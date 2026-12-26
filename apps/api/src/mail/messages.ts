import type { Mail } from './mailer';

/** English and Hindi together, because an account does not record a language. */
export function codeMail(to: string, purpose: string, code: string): Mail {
  const setUp = purpose === 'set_up_second_factor';
  return {
    to,
    subject: setUp ? 'DoctorOne: set up your second sign-in step' : 'DoctorOne: verify your email',
    text: [
      `Your DoctorOne code is ${code}. It works for 30 minutes.`,
      'If you did not ask for it, ignore this message and do not share the code.',
      '',
      `आपका DoctorOne कोड ${code} है। यह 30 मिनट तक काम करेगा।`,
      'यदि आपने यह नहीं माँगा था, तो इस संदेश को अनदेखा करें और कोड किसी को न बताएँ।',
    ].join('\n'),
  };
}
