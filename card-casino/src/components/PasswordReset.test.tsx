// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import { AuthGate } from './AuthGate';
import * as api from '../api';
import { ApiError } from '../api';

vi.mock('../api', async (orig) => {
  const actual = await orig<typeof import('../api')>();
  return { ...actual, forgotPassword: vi.fn(), resetPassword: vi.fn() };
});

beforeEach(() => {
  vi.resetAllMocks();
  window.sessionStorage.clear();
});
afterEach(() => cleanup());

type User = ReturnType<typeof userEvent.setup>;

async function open(): Promise<User> {
  const user = userEvent.setup();
  render(
    <AuthGate>
      <p>The casino floor</p>
    </AuthGate>,
  );
  await user.click(screen.getByRole('button', { name: /forgot password/i }));
  return user;
}

async function requestCode(user: User) {
  await user.type(screen.getByLabelText(/email/i), 'Ada@Example.com');
  await user.click(screen.getByRole('button', { name: /send code/i }));
  await screen.findByLabelText(/reset code/i);
}

async function setNewPassword(user: User, code = '123456', password = 'bricks456') {
  await user.type(screen.getByLabelText(/reset code/i), code);
  await user.type(screen.getByLabelText(/new password/i), password);
  await user.click(screen.getByRole('button', { name: /set new password/i }));
}

describe('forgot password', () => {
  it('sends a code, sets the new password and returns to login with the email filled in', async () => {
    const user = await open();
    await requestCode(user);
    expect(api.forgotPassword).toHaveBeenCalledWith({ email: 'ada@example.com' });
    await setNewPassword(user);
    expect(api.resetPassword).toHaveBeenCalledWith({ email: 'ada@example.com', code: '123456', password: 'bricks456' });
    await user.click(await screen.findByRole('button', { name: /back to login/i }));
    expect(screen.getByLabelText(/email/i)).toHaveValue('ada@example.com');
    expect(screen.getByLabelText(/password/i, { selector: 'input' })).toHaveValue('');
  });

  it('blocks a bad email without calling the API', async () => {
    const user = await open();
    await user.type(screen.getByLabelText(/email/i), 'nope');
    await user.click(screen.getByRole('button', { name: /send code/i }));
    expect(screen.getByText(/valid email/i)).toBeInTheDocument();
    expect(api.forgotPassword).not.toHaveBeenCalled();
  });

  it('blocks a short code and a weak password without calling the API', async () => {
    const user = await open();
    await requestCode(user);
    await setNewPassword(user, '12', 'short');
    expect(screen.getByText(/enter the 6-digit code/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/new password/i)).toHaveAttribute('aria-invalid', 'true');
    expect(api.resetPassword).not.toHaveBeenCalled();
  });

  it.each([
    ['CODE_INVALID', undefined, /code is incorrect/i],
    ['CODE_EXPIRED', undefined, /code has expired/i],
    ['VALIDATION_ERROR', { password: 'x' }, /password was not accepted/i],
    ['RATE_LIMITED', undefined, /too many requests/i],
    ['NETWORK_ERROR', undefined, /could not reach the server/i],
  ])('explains %s and stays on the step', async (code, fields, text) => {
    vi.mocked(api.resetPassword).mockRejectedValue(new ApiError(400, code, 'x', fields));
    const user = await open();
    await requestCode(user);
    await setNewPassword(user);
    expect(await screen.findByText(text)).toBeInTheDocument();
    expect(screen.getByLabelText(/reset code/i)).toBeInTheDocument();
  });

  it('stays on the first step when sending the code fails', async () => {
    vi.mocked(api.forgotPassword).mockRejectedValue(new ApiError(429, 'RATE_LIMITED', 'x'));
    const user = await open();
    await user.type(screen.getByLabelText(/email/i), 'ada@example.com');
    await user.click(screen.getByRole('button', { name: /send code/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/too many requests/i);
    expect(screen.queryByLabelText(/reset code/i)).not.toBeInTheDocument();
  });

  it('can send another code', async () => {
    const user = await open();
    await requestCode(user);
    await user.click(screen.getByRole('button', { name: /resend code/i }));
    expect(await screen.findByRole('status')).toHaveTextContent(/new code/i);
    expect(api.forgotPassword).toHaveBeenCalledTimes(2);
  });
});
