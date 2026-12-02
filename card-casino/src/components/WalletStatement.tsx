import { useEffect, useState } from 'react';
import { getWalletStatement, type Wallet, type WalletStatementPage } from '../api';
import { useI18n } from '../i18n';

const copy = {
  en: { practice: 'Practice coins', ranked: 'Ranked coins', title: 'Bank statement', loading: 'Loading…', error: 'Could not load your statement.', retry: 'Retry', more: 'Load more', empty: 'No entries on this page.', date: 'Date', change: 'Change', balance: 'Balance', history: (days: number) => `History may be incomplete. Entries expire after ${days} days.` },
  zh: { practice: '练习币', ranked: '排位币', title: '银行账单', loading: '加载中…', error: '无法加载账单。', retry: '重试', more: '加载更多', empty: '此页没有记录。', date: '日期', change: '变动', balance: '余额', history: (days: number) => `历史记录可能不完整。记录将在 ${days} 天后过期。` },
};

export function WalletBalance({ practice, ranked }: { practice: number; ranked: number | null }) {
  const { lang } = useI18n();
  const labels = lang.startsWith('zh') ? copy.zh : copy.en;
  const [wallet, setWallet] = useState<Wallet>('practice');
  const amount = wallet === 'practice' ? practice : ranked;
  return <button type="button" onClick={() => setWallet(wallet === 'practice' ? 'ranked' : 'practice')}>
    {amount?.toLocaleString(lang) ?? '—'} {labels[wallet]}
  </button>;
}

export function WalletStatement({ token }: { token: string }) {
  const [wallet, setWallet] = useState<Wallet>('practice');
  return <WalletStatementView key={JSON.stringify([token, wallet])} token={token} wallet={wallet} selectWallet={setWallet} />;
}

function WalletStatementView({ token, wallet, selectWallet }: { token: string; wallet: Wallet; selectWallet: (wallet: Wallet) => void }) {
  const { lang } = useI18n();
  const labels = lang.startsWith('zh') ? copy.zh : copy.en;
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
    <h2>{labels.title}</h2>
    <button type="button" aria-pressed={wallet === 'practice'} onClick={() => selectWallet('practice')}>{labels.practice}</button>
    <button type="button" aria-pressed={wallet === 'ranked'} onClick={() => selectWallet('ranked')}>{labels.ranked}</button>
    {last && !last.historyComplete && <p>{labels.history(last.retentionDays)}</p>}
    {entries.length > 0 && <table>
      <thead><tr><th>{labels.date}</th><th>{labels.change}</th><th>{labels.balance}</th></tr></thead>
      <tbody>{entries.map(entry => <tr key={entry.id}>
        <td><time dateTime={entry.at}>{new Date(entry.at).toLocaleDateString(lang)}</time></td>
        <td>{new Intl.NumberFormat(lang, { signDisplay: 'exceptZero' }).format(entry.change)}</td>
        <td>{entry.after.toLocaleString(lang)}</td>
      </tr>)}</tbody>
    </table>}
    {status === 'loaded' && entries.length === 0 && <p>{labels.empty}</p>}
    {status === 'loading' && <p role="status">{labels.loading}</p>}
    {status === 'error' && <><p role="alert">{labels.error}</p><button type="button" onClick={() => load(request.before)}>{labels.retry}</button></>}
    {status === 'loaded' && last?.next && <button type="button" onClick={() => load(last.next)}>{labels.more}</button>}
  </section>;
}

