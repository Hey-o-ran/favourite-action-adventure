import { useEffect, useState } from 'react';
import { getRankedBalance, getWalletStatement, type Wallet, type WalletStatementPage } from '../api';
import { useI18n } from '../i18n';

export function WalletBalance({ practice, token }: { practice: number; token: string }) {
  const { t } = useI18n();
  const [wallet, setWallet] = useState<Wallet>('practice');
  const [ranked, setRanked] = useState<number | null>(null);
  useEffect(() => {
    if (wallet !== 'ranked') return;
    let active = true;
    getRankedBalance(token).then((r) => { if (active) setRanked(r.balance); }).catch(() => {});
    return () => { active = false; };
  }, [wallet, token]);
  const amount = wallet === 'practice' ? practice : ranked;
  // Only switches which balance is shown; nothing is moved or converted.
  return <button type="button" className="balance" aria-live="polite" title={t('wallet.switchHint')} onClick={() => setWallet(wallet === 'practice' ? 'ranked' : 'practice')}>
    {t('header.coins', { amount: amount === null ? '—' : amount })} <small>({t(wallet === 'practice' ? 'wallet.practiceTag' : 'wallet.rankedTag')})</small>
  </button>;
}

export function WalletStatement({ token }: { token: string }) {
  const [wallet, setWallet] = useState<Wallet>('practice');
  return <WalletStatementView key={JSON.stringify([token, wallet])} token={token} wallet={wallet} selectWallet={setWallet} />;
}

function WalletStatementView({ token, wallet, selectWallet }: { token: string; wallet: Wallet; selectWallet: (wallet: Wallet) => void }) {
  const { lang, t } = useI18n();

  const [pages, setPages] = useState<WalletStatementPage[]>([]);
  const [request, setRequest] = useState<{ before?: string }>({});
  const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>('loading');
  useEffect(() => {
    let active = true;
    getWalletStatement(token, wallet, request.before).then(page => {
      if (!active) return;
      setPages(previous => [...previous, page]);
      setStatus('loaded');
    }).catch(() => { if (active) setStatus('error'); });
    return () => { active = false; };
  }, [token, wallet, request]);
  const last = pages[pages.length - 1];
  const entries = pages.flatMap(page => page.entries);
  function load(before?: string) {
    setStatus('loading');
    setRequest({ before });
  }
  return <section>
    <h2>{t('wallet.title')}</h2>
    <button type="button" aria-pressed={wallet === 'practice'} onClick={() => selectWallet('practice')}>{t('wallet.practice')}</button>
    <button type="button" aria-pressed={wallet === 'ranked'} onClick={() => selectWallet('ranked')}>{t('wallet.ranked')}</button>
    {last && !last.historyComplete && <p>{t('wallet.history', { days: last.retentionDays })}</p>}
    {entries.length > 0 && <table>
      <thead><tr><th>{t('wallet.date')}</th><th>{t('wallet.change')}</th><th>{t('wallet.balance')}</th></tr></thead>
      <tbody>{entries.map(entry => <tr key={entry.id}>
        <td><time dateTime={entry.at}>{new Date(entry.at).toLocaleDateString(lang)}</time></td>
        <td>{new Intl.NumberFormat(lang, { signDisplay: 'exceptZero' }).format(entry.change)}</td>
        <td>{entry.after.toLocaleString(lang)}</td>
      </tr>)}</tbody>
    </table>}
    {status === 'loaded' && entries.length === 0 && <p>{t('wallet.empty')}</p>}
    {status === 'loading' && <p role="status">{t('wallet.statementLoading')}</p>}
    {status === 'error' && <><p role="alert">{t('wallet.error')}</p><button type="button" onClick={() => load(request.before)}>{t('wallet.retry')}</button></>}
    {status === 'loaded' && last?.next && <button type="button" onClick={() => load(last.next)}>{t('wallet.more')}</button>}
  </section>;
}

