import { useState, type FormEvent } from 'react';
import { ApiError, forgotPassword, resetPassword } from '../api';
import { useI18n, type Translate } from '../i18n';
import { validateRegistration, type FieldErrors } from '../validate';

type Step = 'request' | 'reset' | 'done';

interface Outcome {
  general?: string;
  fields?: FieldErrors;
}

function describe(err: unknown, t: Translate): Outcome {
  if (!(err instanceof ApiError)) return { general: t('error.generic') };
  switch (err.code) {
    case 'CODE_INVALID':
      return { fields: { code: t('register.codeWrong') } };
    case 'CODE_EXPIRED':
      return { fields: { code: t('register.codeExpired') } };
    case 'VALIDATION_ERROR':
      // The server's wording is English only, so each field it names gets our own text.
      if (err.fields?.password) return { fields: { password: t('reset.passwordRejected') } };
      if (err.fields?.email) return { general: t('validate.email') };
      if (err.fields?.code) return { fields: { code: t('register.codeFormat') } };
      return { general: t('error.generic') };
    case 'RATE_LIMITED':
      return { general: t('error.rateLimited') };
    case 'NETWORK_ERROR':
      return { general: t('error.network') };
    default:
      return { general: t('error.generic') };
  }
}

/** Asks for a reset code by email, then sets a new password with it. */
export function PasswordReset({ initialEmail, onBack }: { initialEmail: string; onBack: (email?: string) => void }) {
  const { t } = useI18n();
  const [step, setStep] = useState<Step>('request');
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [general, setGeneral] = useState<string>();
  const [resent, setResent] = useState(false);
  const [busy, setBusy] = useState(false);

  const address = email.trim().toLowerCase();
  const clear = () => {
    setErrors({});
    setGeneral(undefined);
    setResent(false);
  };
  /** The same rules as sign-up, which the server applies to a new password too. */
  const check = () => validateRegistration({ displayName: '', email: address, password }, t);

  /** Runs one API call with the buttons disabled, and shows what went wrong if it fails. */
  async function run(call: () => Promise<void>, then: () => void) {
    setBusy(true);
    try {
      await call();
      then();
    } catch (err) {
      const outcome = describe(err, t);
      setErrors(outcome.fields ?? {});
      setGeneral(outcome.general);
    } finally {
      setBusy(false);
    }
  }

  async function onRequest(e: FormEvent) {
    e.preventDefault();
    clear();
    const bad = check().email;
    if (bad) return setErrors({ email: bad });
    await run(
      () => forgotPassword({ email: address }),
      () => setStep('reset'),
    );
  }

  async function onResend() {
    clear();
    await run(
      () => forgotPassword({ email: address }),
      () => setResent(true),
    );
  }

  async function onReset(e: FormEvent) {
    e.preventDefault();
    clear();
    const local: FieldErrors = {};
    if (!/^\d{6}$/.test(code)) local.code = t('register.codeFormat');
    const weak = check().password;
    if (weak) local.password = weak;
    if (local.code || local.password) return setErrors(local);
    await run(
      () => resetPassword({ email: address, code, password }),
      () => {
        setPassword('');
        setStep('done');
      },
    );
  }

  const back = (
    <button type="button" onClick={() => onBack()} disabled={busy}>
      {t('register.backToLogin')}
    </button>
  );

  if (step === 'done') {
    return (
      <div className="login">
        <div className="login-card">
          <h1>{t('reset.doneTitle')}</h1>
          <p className="hint" role="status">{t('reset.doneText')}</p>
          <button className="primary" type="button" autoFocus onClick={() => onBack(address)}>
            {t('register.backToLogin')}
          </button>
        </div>
      </div>
    );
  }

  if (step === 'request') {
    return (
      <div className="login">
        <form key="request" className="login-card" onSubmit={onRequest} noValidate>
          <h1>{t('reset.title')}</h1>
          <p className="hint">{t('reset.intro')}</p>
          {general && <p role="alert" className="login-error">{general}</p>}
          <label>
            {t('login.email')}
            <input
              type="email"
              autoComplete="email"
              autoFocus
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                clear();
              }}
              aria-invalid={!!errors.email}
            />
          </label>
          {errors.email && <p className="login-error">{errors.email}</p>}
          <button className="primary" type="submit" disabled={busy}>
            {busy ? t('reset.sending') : t('reset.send')}
          </button>
          {back}
        </form>
      </div>
    );
  }

  return (
    <div className="login">
      <form key="reset" className="login-card" onSubmit={onReset} noValidate>
        <h1>{t('reset.title')}</h1>
        <p className="hint">{t('reset.sent', { email: address })}</p>
        {resent && <p role="status">{t('register.newCodeSent')}</p>}
        {general && <p role="alert" className="login-error">{general}</p>}
        <label>
          {t('reset.code')}
          <input
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            autoFocus
            value={code}
            onChange={(e) => {
              setCode(e.target.value.trim());
              setErrors((prev) => ({ ...prev, code: undefined }));
            }}
            aria-invalid={!!errors.code}
          />
        </label>
        {errors.code && <p className="login-error">{errors.code}</p>}
        <label>
          {t('reset.newPassword')}
          <input
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setErrors((prev) => ({ ...prev, password: undefined }));
            }}
            aria-invalid={!!errors.password}
          />
        </label>
        {errors.password ? (
          <p className="login-error">{errors.password}</p>
        ) : (
          <p className="hint">{t('register.passwordHint')}</p>
        )}
        <button className="primary" type="submit" disabled={busy}>
          {busy ? t('reset.saving') : t('reset.submit')}
        </button>
        <button type="button" onClick={onResend} disabled={busy}>
          {t('register.resend')}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            clear();
            setCode('');
            setPassword('');
            setStep('request');
          }}
        >
          {t('reset.otherEmail')}
        </button>
        {back}
      </form>
    </div>
  );
}
