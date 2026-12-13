import { useEffect, useState } from 'react';
import { useI18n, type MessageKey } from '../i18n';
import { chooseClaim, chooseMove } from './fourMahjongBots';
import {
  canWinNow, claimsFor, declareWin, discard, draw, FIRST_HONOUR, makeOwnKong, newTable, nextSeat, ownKongs, SEATS, settleClaims,
  type Claim, type Face, type Meld, type Seat, type Table,
} from './fourMahjongRules';
import './fourMahjong.css';

const YOU: Seat = 0;
/** How long each bot move stays on screen before the next one. */
export const BOT_MS = 800;
const SUITS = ['characters', 'dots', 'bamboo'] as const;
const SUIT_MARKS = ['萬', '●', '竹'];
const HONOURS = ['east', 'south', 'west', 'north', 'red', 'green', 'white'] as const;
const HONOUR_MARKS = ['東', '南', '西', '北', '中', '發', '▢'];

type Translate = ReturnType<typeof useI18n>['t'];
const faceName = (t: Translate, face: Face) => face < FIRST_HONOUR
  ? t(`mahjongFour.face.${SUITS[Math.floor(face / 9)]}` as MessageKey, { n: (face % 9) + 1 })
  : t(`mahjongFour.face.${HONOURS[face - FIRST_HONOUR]}` as MessageKey);

/** The picture on a tile: a number over its suit, or a wind or dragon. Drawn as text, as many phones lack the tile symbols. */
function TileFace({ face }: { face: Face }) {
  const suit = face < FIRST_HONOUR ? SUITS[Math.floor(face / 9)] : HONOURS[face - FIRST_HONOUR];
  return (
    <span className={`mj-face mj-${suit}`} aria-hidden="true">
      {face < FIRST_HONOUR ? <><b>{(face % 9) + 1}</b><small>{SUIT_MARKS[Math.floor(face / 9)]}</small></> : <b>{HONOUR_MARKS[face - FIRST_HONOUR]}</b>}
    </span>
  );
}

function TileRow({ faces, label, last }: { faces: readonly Face[]; label: string; last?: boolean }) {
  const { t } = useI18n();
  return (
    <ul className="mj-row" aria-label={label}>
      {faces.map((face, i) => (
        <li key={i} className={last && i === faces.length - 1 ? 'mj-small mj-last' : 'mj-small'}>
          <TileFace face={face} /><span className="mj-hidden-text">{faceName(t, face)}</span>
        </li>
      ))}
    </ul>
  );
}

/** An example of a winning hand, for the Rules page. */
export function WinningTiles({ label }: { label: string }) {
  return (
    <div className="mj-example" role="img" aria-label={label}>
      {[[3, 4, 5], [15, 15, 15], [27, 27, 27], [18, 19, 20], [31, 31]].map((set, i) => (
        <div key={i} className="mj-row">{set.map((face, j) => <span key={j} className="mj-small"><TileFace face={face} /></span>)}</div>
      ))}
    </div>
  );
}

/** What just happened, for the status line. */
type News = { key: MessageKey; by: Seat; face?: Face; from?: Seat };

export function FourMahjong({ deal = newTable }: { deal?: (dealer: Seat) => Table }) {
  const { t } = useI18n();
  const [table, setTable] = useState<Table>(() => deal(YOU));
  const [picked, setPicked] = useState<number | null>(null);
  const [news, setNews] = useState<News | null>(null);
  const [wins, setWins] = useState<number[]>(() => new Array<number>(SEATS).fill(0));

  const { phase, turn, last, result } = table;
  const myClaims = claimsFor(table, YOU);
  const myTurn = turn === YOU && (phase === 'draw' || phase === 'discard');
  const name = (seat: Seat) => (seat === YOU ? t('mahjongFour.you') : t('mahjongFour.bot', { n: seat }));

  const update = (next: Table, what: News | null) => {
    setTable(next);
    setPicked(null);
    if (what) setNews(what);
    if (next.phase === 'over' && next.result) {
      const { winner } = next.result;
      setWins((w) => w.map((n, seat) => (seat === winner ? n + 1 : n)));
    }
  };

  /** Settles the discard with your answer and the bots' answers. */
  const answer = (mine: Claim | null) => {
    if (!last) return;
    const choices = table.hands.map((_, seat) => (seat === YOU ? mine : chooseClaim(table, seat)));
    const next = settleClaims(table, choices);
    const taker = next.result?.winner ?? next.turn;
    const meld = next.melds[taker].length > table.melds[taker].length ? next.melds[taker][next.melds[taker].length - 1] : undefined;
    update(next, meld ? { key: `mahjongFour.news.${meld.kind}` as MessageKey, by: taker, face: last.face, from: last.by } : null);
  };

  const drop = (face: Face) => update(discard(table, face), { key: 'mahjongFour.news.discard', by: turn, face });
  const kong = (face: Face) => update(makeOwnKong(table, face), { key: 'mahjongFour.news.ownKong', by: turn, face });

  // The bots, and any discard you have no use for, move on by themselves after a short pause.
  const waiting = phase === 'over' || myTurn || (phase === 'claim' && myClaims.length > 0);
  useEffect(() => {
    if (waiting) return;
    const timer = window.setTimeout(() => {
      if (phase === 'claim') return answer(null);
      if (phase === 'draw') return update(draw(table), null);
      const move = chooseMove(table);
      if (move.kind === 'win') update(declareWin(table), null);
      else if (move.kind === 'kong') kong(move.face);
      else drop(move.face);
    }, BOT_MS);
    return () => window.clearTimeout(timer);
    // Every move makes a new table, so the table alone says when to run again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [table]);

  const restart = () => {
    setTable(deal(phase === 'over' ? nextSeat(table.dealer) : table.dealer));
    setPicked(null);
    setNews(null);
  };

  // The tile just drawn sits apart at the end, so you can see what you got.
  const hand = [...table.hands[YOU]];
  const drawn = myTurn && phase === 'discard' ? table.drawn : undefined;
  if (drawn !== undefined) hand.push(...hand.splice(hand.indexOf(drawn), 1));

  const prompt = phase === 'over'
    ? !result ? t('mahjongFour.noWinner')
      : result.winner === YOU ? t(result.from === undefined ? 'mahjongFour.youWinDraw' : 'mahjongFour.youWinDiscard')
        : result.from === undefined ? t('mahjongFour.botWinDraw', { player: name(result.winner) })
          : t('mahjongFour.botWinDiscard', { player: name(result.winner), from: name(result.from) })
    : myTurn ? t(phase === 'draw' ? 'mahjongFour.yourDraw' : 'mahjongFour.yourDiscard')
      : phase === 'claim' && myClaims.length > 0 ? t('mahjongFour.claimPrompt', { tile: faceName(t, last!.face) })
        : t('mahjongFour.wait');

  const claimLabel = (claim: Claim) => claim.kind === 'chow'
    ? t('mahjongFour.chow', { tiles: [0, 1, 2].map((i) => ((claim.low + i) % 9) + 1).join('-') })
    : t(`mahjongFour.${claim.kind}` as MessageKey);

  const meldRows = (melds: readonly Meld[], seat: Seat) => melds.length > 0 && <div className="mj-melds">{melds.map((meld, i) => {
    // Nobody else can see which tiles are in a hidden kong until the hand is over.
    const secret = meld.concealed && seat !== YOU && phase !== 'over';
    return secret
      ? <p key={i} className="mj-secret">{t('mahjongFour.hiddenKong')}</p>
      : <TileRow key={i} faces={meld.faces} label={t(`mahjongFour.meld.${meld.kind}` as MessageKey)} />;
  })}</div>;

  return (
    <section className="table mj">
      <h2>{t('game.mahjong-four.name')}</h2>
      <p className="hint">{t('mahjongFour.instructions')}</p>
      <p className="mj-counts">
        <span>{t('mahjongFour.wall', { count: table.wall.length })}</span>
        <span>{t('mahjongFour.wins', { you: wins[YOU], bots: wins.slice(1).reduce((a, b) => a + b, 0) })}</span>
      </p>

      <div className="mj-bots">
        {[1, 2, 3].map((seat) => (
          <div key={seat} className={turn === seat && phase !== 'over' ? 'mj-seat turn' : 'mj-seat'}>
            <h3>{name(seat)}{table.dealer === seat && <small> {t('mahjongFour.dealer')}</small>}</h3>
            {phase === 'over'
              ? <TileRow faces={table.hands[seat]} label={t('mahjongFour.handOf', { player: name(seat) })} />
              : <p className="mj-held">{t('mahjongFour.held', { count: table.hands[seat].length })}</p>}
            {meldRows(table.melds[seat], seat)}
            <TileRow faces={table.discards[seat]} label={t('mahjongFour.discardsOf', { player: name(seat) })} last={phase === 'claim' && last?.by === seat} />
          </div>
        ))}
      </div>

      <div className="mj-status" aria-live="polite">
        {news && phase !== 'over' && (
          <p>{t(news.key, {
            player: name(news.by),
            tile: news.face === undefined ? '' : faceName(t, news.face),
            from: news.from === undefined ? '' : name(news.from),
          })}</p>
        )}
        <p className="mj-prompt">{prompt}</p>
      </div>

      <div className="actions">
        {phase === 'over' && <button type="button" className="primary" onClick={restart}>{t('mahjongFour.next')}</button>}
        {myTurn && phase === 'draw' && <button type="button" className="primary" onClick={() => update(draw(table), null)}>{t('mahjongFour.draw')}</button>}
        {myTurn && phase === 'discard' && (
          <>
            {canWinNow(table) && <button type="button" className="primary" onClick={() => update(declareWin(table), null)}>{t('mahjongFour.win')}</button>}
            {ownKongs(table).map((face) => <button type="button" key={face} onClick={() => kong(face)}>{t('mahjongFour.kongOf', { tile: faceName(t, face) })}</button>)}
            <button type="button" className={canWinNow(table) ? undefined : 'primary'} disabled={picked === null} onClick={() => picked !== null && drop(hand[picked])}>
              {picked === null ? t('mahjongFour.discard') : t('mahjongFour.discardTile', { tile: faceName(t, hand[picked]) })}
            </button>
          </>
        )}
        {phase === 'claim' && myClaims.length > 0 && (
          <>
            {myClaims.map((claim) => (
              <button type="button" key={claim.kind === 'chow' ? `chow${claim.low}` : claim.kind} className={claim.kind === 'win' ? 'primary' : undefined} onClick={() => answer(claim)}>
                {claimLabel(claim)}
              </button>
            ))}
            <button type="button" onClick={() => answer(null)}>{t('mahjongFour.pass')}</button>
          </>
        )}
      </div>

      <h3>{t('mahjongFour.yourTiles')}{table.dealer === YOU && <small> {t('mahjongFour.dealer')}</small>}</h3>
      <div className="mj-hand" role="group" aria-label={t('mahjongFour.yourTiles')}>
        {hand.map((face, i) => (
          <button
            type="button" key={i}
            className={drawn !== undefined && i === hand.length - 1 ? 'mj-tile mj-drawn' : 'mj-tile'}
            aria-label={drawn !== undefined && i === hand.length - 1 ? t('mahjongFour.justDrawn', { tile: faceName(t, face) }) : faceName(t, face)}
            aria-pressed={picked === i}
            disabled={!(myTurn && phase === 'discard')}
            onClick={() => setPicked(picked === i ? null : i)}
          ><TileFace face={face} /></button>
        ))}
      </div>
      {meldRows(table.melds[YOU], YOU)}
      <h3>{t('mahjongFour.yourDiscards')}</h3>
      <TileRow faces={table.discards[YOU]} label={t('mahjongFour.yourDiscards')} last={phase === 'claim' && last?.by === YOU} />
    </section>
  );
}
