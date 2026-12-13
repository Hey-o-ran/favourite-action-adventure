import { useState, type ComponentType } from 'react';
import { CardAppearance } from './components/CardAppearance';
import { Shop } from './components/Shop';
import { useCosmetics } from './cosmetics';
import { useWallet } from './wallet';
import { Blackjack } from './games/Blackjack';
import { BlackjackModes } from './games/PrivateBlackjack';
import { LandlordModes } from './games/LandlordRoomScreen';
import { SpeedModes } from './games/SpeedRoomScreen';
import { Klondike } from './games/Klondike';
import { LiarsDiceGame } from './games/LiarsDiceGame';
import { FourMahjong } from './games/FourMahjong';
import { Mahjong } from './games/Mahjong';
import { VideoPoker } from './games/VideoPoker';
import { HigherLower } from './games/HigherLower';
import { RedDog } from './games/RedDog';
import { Baccarat } from './games/Baccarat';
import { CrazyEights } from './games/CrazyEights';
import { Holdem } from './games/Holdem';
import { Gin } from './games/Gin';
import { Landlord } from './games/Landlord';
import { Shengji } from './games/Shengji';
import { Roulette } from './games/Roulette';
import { Slots } from './games/Slots';
import { Snake } from './games/Snake';
import { Speed } from './games/Speed';
import { GameNav } from './components/GameNav';
import { Rules } from './components/Rules';
import { UpdateLog } from './components/UpdateLog';
import { DisplayName } from './components/DisplayName';
import { AdminPanel } from './components/AdminPanel';
import { AdminGate } from './components/AdminGate';
import { BlackjackHistory } from './components/BlackjackHistory';
import { Friends } from './components/Friends';
import { WalletBalance, WalletStatement } from './components/WalletStatement';
import { OpenPlayerProfile, PlayerName, PlayerProfile, type ProfileTarget } from './components/PlayerProfile';
import { Leaderboard } from './components/Leaderboard';
import { AnnouncementBar } from './components/AnnouncementBar';
import { PlayerUpdateBanner } from './components/PlayerUpdateBanner';
import { SaveStatus } from './components/SaveStatus';
import { DailyBonus } from './components/DailyBonus';
import { WeeklyChallenges } from './components/WeeklyChallenges';
import { GameScope, usePlaytime } from './statsRecorder';
import { HeaderMenu, type MenuItem } from './components/HeaderMenu';
import { useSession } from './session';
import { LANGUAGES, factText, gameText, useI18n } from './i18n';
import { NO_FILTERS, UNCLEAR_ORIGIN, originLabel, type Filters, type GameFacts, type SortOrder } from './gameFilters';

interface GameEntry extends GameFacts {
  id: string;
  name: string;
  blurb: string;
  Component: ComponentType;
}

/**
 * Add new games here. Each one manages its own state and uses the shared wallet.
 * The facts (origin, players, type, skill) feed the filters, so fill them in for every game.
 */
const GAMES: GameEntry[] = [
  {
    id: 'blackjack',
    name: 'Blackjack',
    blurb: 'Beat the dealer to 21 without going over. Blackjack pays 3 to 2.',
    category: 'Card games',
    origin: 'Spain',
    originNote: 'The earliest mention of a 21 game is Spanish, from about 1601. France made it popular as "vingt-et-un".',
    players: 'Vs the house',
    type: 'Beat the dealer',
    skill: 'Mix of both',
    difficulty: 'Easy',
    popularity: 7,
    length: 1,
    Component: Blackjack,
  },
  {
    id: 'baccarat',
    name: 'Baccarat',
    blurb: 'Bet on Player, Banker or a Tie. The hand closest to 9 wins. The cards play themselves out.',
    category: 'Card games',
    origin: 'Italy',
    originNote: 'Most stories say it began in Italy hundreds of years ago and became famous in France.',
    players: 'Vs the house',
    type: 'Bet on a winner',
    skill: 'Mostly luck',
    difficulty: 'Easy',
    popularity: 8,
    length: 0.5,
    Component: Baccarat,
  },
  {
    id: 'red-dog',
    name: 'Red Dog',
    blurb: 'Two cards are dealt. Bet that a third card lands between them. The tighter the gap, the bigger the payout.',
    category: 'Card games',
    origin: 'United States',
    originNote: 'It comes from American card rooms, and is also known as Yablon and Acey-Deucey.',
    players: 'Vs the house',
    type: 'Guess the card',
    skill: 'Mostly luck',
    difficulty: 'Easy',
    popularity: 13,
    length: 1,
    Component: RedDog,
  },
  {
    id: 'video-poker',
    name: 'Jacks or Better',
    blurb: 'Five-card draw video poker. Hold your best cards, draw, and get paid for a winning hand.',
    category: 'Card games',
    origin: 'United States',
    originNote: 'Draw poker is an American game, and video poker machines were first built in the US.',
    players: 'Vs the house',
    type: 'Poker',
    skill: 'Mix of both',
    difficulty: 'Medium',
    popularity: 9,
    length: 0.5,
    Component: VideoPoker,
  },
  {
    id: 'klondike',
    name: 'Klondike Solitaire',
    blurb: 'Bet to deal. Build all four foundations to win 2× your bet. Give up or get stuck and you lose it.',
    category: 'Card games',
    origin: UNCLEAR_ORIGIN,
    originNote: "It's named after the Klondike gold rush in Canada, but solitaire games in general come from Europe.",
    players: 'Solo',
    type: 'Solitaire',
    skill: 'Mostly skill',
    difficulty: 'Easy',
    popularity: 4,
    length: 10,
    Component: Klondike,
  },
  {
    id: 'higher-lower',
    name: 'Higher or Lower',
    blurb: 'Guess whether the next card is higher or lower. Each correct guess grows the pot. Cash out any time.',
    category: 'Card games',
    origin: UNCLEAR_ORIGIN,
    originNote: 'Nobody knows who invented it. TV shows like "Play Your Cards Right" made it famous.',
    players: 'Solo',
    type: 'Guess the card',
    skill: 'Mostly luck',
    difficulty: 'Easy',
    popularity: 12,
    length: 1,
    Component: HigherLower,
  },
  {
    id: 'crazy-eights',
    name: 'Crazy Eights',
    blurb: 'Match the top card by suit or rank. 8s are wild. Be first to empty your hand to win 2× your bet.',
    category: 'Card games',
    origin: 'United States',
    originNote: 'The best-known American game in the "Eights" family, from the 1930s and 1940s.',
    players: '2 players',
    type: 'Empty your hand',
    skill: 'Mix of both',
    difficulty: 'Easy',
    popularity: 11,
    length: 5,
    Component: CrazyEights,
  },
  {
    id: 'holdem',
    name: "Texas Hold'em",
    blurb: 'Poker against two bots. Make the best five-card hand from your two cards and the five shared ones.',
    category: 'Card games',
    origin: 'United States',
    originNote: "It's said to have started in Texas in the early 1900s, and is now the most famous poker game.",
    players: '3+ players',
    type: 'Poker',
    skill: 'Mostly skill',
    difficulty: 'Hard',
    popularity: 5,
    length: 5,
    Component: Holdem,
  },
  {
    id: 'gin-rummy',
    name: 'Gin Rummy',
    blurb: 'Match cards into sets and runs, then knock. Play hands against the bot until one of you reaches 100 points.',
    category: 'Card games',
    origin: 'United States',
    originNote: 'It was invented in New York around 1909 by a card teacher named Elwood Baker, and was hugely popular in the 1930s and 40s.',
    players: '2 players',
    type: 'Make sets and runs',
    skill: 'Mostly skill',
    difficulty: 'Medium',
    popularity: 10,
    length: 15,
    Component: Gin,
  },
  {
    id: 'landlord',
    name: 'Landlord (Dou Dizhu)',
    blurb: 'Two bots, one deck. Bid to be the landlord, then empty your hand before the other side does. The landlord plays alone against the two peasants.',
    category: 'Card games',
    origin: 'China',
    originNote: 'Dou Dizhu is a Chinese card game that became hugely popular in the 2000s, when online versions put it on millions of phones and computers.',
    players: '3+ players',
    type: 'Empty your hand',
    skill: 'Mix of both',
    difficulty: 'Medium',
    popularity: 2,
    length: 8,
    Component: Landlord,
  },
  {
    id: 'shengji',
    name: 'Shengji (80 Points)',
    blurb: 'Four players, two decks, two teams. You and your partner face two bots: win tricks, take the points, and climb from level 2 to ace.',
    category: 'Card games',
    origin: 'China',
    originNote: 'Shengji ("moving up") is a Chinese trick-taking game. It is also called Tractor, after its famous run of pairs, and is played across China and by Chinese communities around the world.',
    players: '3+ players',
    type: 'Win tricks',
    skill: 'Mostly skill',
    difficulty: 'Hard',
    popularity: 14,
    length: 20,
    Component: Shengji,
  },
  {
    id: 'roulette',
    name: 'Roulette',
    blurb: 'Put chips on numbers, colours and more, then spin the wheel. A single number pays 35 to 1.',
    category: 'Non-card games',
    origin: 'France',
    originNote: 'The name means "little wheel" in French. The game we know today appeared in Paris in the 1700s.',
    players: 'Vs the house',
    type: 'Spin the wheel',
    skill: 'Mostly luck',
    difficulty: 'Easy',
    popularity: 6,
    length: 0.5,
    Component: Roulette,
  },
  {
    id: 'slots',
    name: 'Slots',
    blurb: 'Spin three reels and line up the symbols on the middle line. Three 7s pays 100 times your bet!',
    category: 'Non-card games',
    origin: 'United States',
    originNote: 'The first real slot machine, the Liberty Bell, was built in San Francisco in about 1895 by Charles Fey.',
    players: 'Vs the house',
    type: 'Spin the reels',
    skill: 'Mostly luck',
    difficulty: 'Easy',
    popularity: 1,
    length: 0.2,
    Component: Slots,
  },
  {
    id: 'liars-dice',
    name: "Liar's Dice",
    blurb: 'Bid on hidden dice and challenge the bots.',
    category: 'Non-card games',
    origin: UNCLEAR_ORIGIN,
    originNote: 'A bluffing game played with hidden dice in many places around the world.',
    players: '3+ players',
    type: 'Dice and bluffing',
    skill: 'Mix of both',
    difficulty: 'Medium',
    popularity: 16,
    length: 10,
    Component: LiarsDiceGame,
  },
  {
    id: 'mahjong-four',
    name: 'Mahjong',
    blurb: 'Draw, discard and match tiles. Be the first of four players to make four sets and a pair.',
    category: 'Non-card games',
    origin: 'China',
    originNote: 'It grew out of Chinese card and tile games and took its present form in China in the 1800s.',
    players: '3+ players',
    type: 'Make sets and runs',
    skill: 'Mostly skill',
    difficulty: 'Hard',
    popularity: 5,
    length: 10,
    Component: FourMahjong,
  },
  {
    id: 'mahjong',
    name: 'Mahjong Solitaire',
    blurb: 'Match free tiles and clear the board.',
    category: 'Non-card games',
    origin: UNCLEAR_ORIGIN,
    originNote: 'A tile-matching solitaire puzzle inspired by Mahjong tiles.',
    players: 'Solo',
    type: 'Solitaire',
    skill: 'Mostly skill',
    difficulty: 'Easy',
    popularity: 16,
    length: 15,
    Component: Mahjong,
  },
  {
    id: 'snake',
    name: 'Snake',
    blurb: 'Eat fruit to grow longer without crashing. Free to play, with your own speed, board size and keys.',
    category: 'Arcade games',
    origin: UNCLEAR_ORIGIN,
    originNote: 'The idea goes back to Blockade, an arcade game from 1976. Nokia phones made Snake a worldwide hit in the late 1990s.',
    players: 'Solo',
    type: 'Arcade',
    skill: 'Mostly skill',
    difficulty: 'Easy',
    popularity: 3,
    length: 3,
    Component: Snake,
  },
  {
    id: 'speed',
    name: 'Speed',
    blurb: 'Play cards one rank higher or lower as fast as you can. Race the bot to empty your stock first.',
    category: 'Card games',
    origin: UNCLEAR_ORIGIN,
    originNote: 'A fast two-player card race in which both players play at once. Its origin is unclear.',
    players: '2 players',
    type: 'Race',
    skill: 'Mostly skill',
    difficulty: 'Easy',
    popularity: 12,
    length: 5,
    Component: Speed,
  },
];

export function App() {
  const { balance, flush, refresh } = useWallet();
  const { session, logout: endSession } = useSession();
  const { t, lang, setLang } = useI18n();
  /** Saves any unsaved coin change first, so logging out never loses it. */
  const logout = async () => {
    try {
      await flush();
    } finally {
      endSession();
    }
  };
  const cosmetics = useCosmetics(session.idToken, endSession);
  const [activeId, setActiveId] = useState(GAMES[0].id);
  const storageKey = `card-casino.games.${session.user.userId}`;
  const readGames = (kind: string): string[] => {
    try {
      const value: unknown = JSON.parse(localStorage.getItem(`${storageKey}.${kind}`) || '[]');
      return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string' && GAMES.some((game) => game.id === id)) : [];
    } catch { return []; }
  };
  const [favourites, setFavourites] = useState<string[]>(() => readGames('favourites'));
  const [recent, setRecent] = useState<string[]>(() => readGames('recent'));
  const saveGames = (kind: string, ids: string[]) => {
    try { localStorage.setItem(`${storageKey}.${kind}`, JSON.stringify(ids)); } catch { /* Storage may be unavailable. */ }
  };
  const selectGame = (id: string) => {
    setActiveId(id);
    setRecent((previous) => {
      const next = [id, ...previous.filter((item) => item !== id)].slice(0, 5);
      saveGames('recent', next);
      return next;
    });
  };
  const toggleFavourite = (id: string) => {
    setFavourites((previous) => {
      const next = previous.includes(id) ? previous.filter((item) => item !== id) : [...previous, id];
      saveGames('favourites', next);
      return next;
    });
  };
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [sort, setSort] = useState<SortOrder>('default');
  const [view, setView] = useState<'game' | 'rules' | 'updates' | 'admin' | 'leaderboard' | 'display-name' | 'appearance' | 'statement' | 'blackjack-history' | 'friends' | 'shop'>('game');
  // Time spent playing, for the stats: only counted while a game is showing, not the rules or the leaderboard.
  const [profileTarget, setProfileTarget] = useState<ProfileTarget | null>(null);
  // Liar's Dice, both Mahjong games and Speed have no server stats entry yet; do not send unsupported playtime reports.
  usePlaytime(activeId, view === 'game' && !profileTarget && activeId !== 'liars-dice' && activeId !== 'mahjong' && activeId !== 'mahjong-four' && activeId !== 'speed');
  const showRules = view !== 'game';
  /** Set once the admin password has been entered. It lasts until the page is reloaded or you log out. */
  const [adminUnlocked, setAdminUnlocked] = useState(false);
  /** Clicking the button for the page you're already on takes you back to the games. */
  const toggleView = (target: 'rules' | 'updates' | 'admin' | 'leaderboard' | 'display-name' | 'appearance' | 'statement' | 'blackjack-history' | 'friends' | 'shop') => setView((v) => (v === target ? 'game' : target));
  /** The games with their names, blurbs and history in the chosen language. The facts stay as they are: filters match on them. */
  const games = GAMES.map((g) => ({
    ...g,
    name: gameText(t, g.id, 'name', g.name),
    blurb: gameText(t, g.id, 'blurb', g.blurb),
    originNote: g.originNote === undefined ? undefined : gameText(t, g.id, 'note', g.originNote),
  }));
  const active = games.find((g) => g.id === activeId)!;

  /** Everything that used to sit along the top of the screen. The page you're on turns into "Back to game". */
  const page = (target: 'updates' | 'leaderboard' | 'rules' | 'admin' | 'display-name' | 'appearance' | 'statement' | 'blackjack-history' | 'friends' | 'shop', label: string): MenuItem => ({
    id: target,
    label: view === target ? t('menu.back') : label,
    current: view === target,
    onSelect: () => toggleView(target),
  });
  const menuItems: MenuItem[] = [
    page('updates', t('menu.whatsNew')),
    page('friends', t('friends.title')),
    page('leaderboard', t('menu.leaderboard')),
    page('shop', t('menu.shop')),
    page('rules', t('menu.rules')),
    page('display-name', t('nameChange.title')),
    page('appearance', t('appearance.title')),
    page('statement', t('wallet.title')),
    page('blackjack-history', t('blackjackHistory.title')),
    ...(session.user.isAdmin ? [page('admin', t('menu.admin'))] : []),
    ...LANGUAGES.map(
      ({ id, label }, i): MenuItem => ({
        id: `language-${id}`,
        label,
        checked: lang === id,
        heading: i === 0 ? t('menu.language') : undefined,
        onSelect: () => setLang(id),
      }),
    ),
    { id: 'logout', label: t('menu.logout'), onSelect: logout },
  ];

  return (
    <OpenPlayerProfile.Provider value={setProfileTarget}>
      {profileTarget && <PlayerProfile key={profileTarget.kind + ':' + profileTarget.id} target={profileTarget} onBack={() => setProfileTarget(null)} />}
      <div className="app" hidden={profileTarget !== null}>
      <AnnouncementBar />
      <PlayerUpdateBanner />
      <header>
        <h1>{t('header.title')}</h1>
        <div className="header-actions">
          <PlayerName userId={session.user.userId} name={session.user.displayName} />
          <WalletBalance practice={balance} token={session.idToken} />
          <HeaderMenu items={menuItems} menuLabel={t('menu.menu')} closeLabel={t('menu.close')} />
        </div>
      </header>

      <SaveStatus />

      {view === 'rules' && (
        <Rules
          games={games}
          gameId={activeId}
          onSelect={selectGame}
          filters={filters}
          onFiltersChange={setFilters}
          sort={sort}
          onSortChange={setSort}
        />
      )}
      {view === 'updates' && <UpdateLog />}
      {view === 'display-name' && <DisplayName />}
      <CardAppearance visible={view === 'appearance'} cosmetics={cosmetics} />
      {view === 'shop' && <Shop cosmetics={cosmetics} />}
      {view === 'leaderboard' && <Leaderboard />}
      {view === 'statement' && <WalletStatement token={session.idToken} />}
      {view === 'blackjack-history' && <BlackjackHistory />}
      {view === 'friends' && <Friends />}
      {view === 'admin' && session.user.isAdmin && (adminUnlocked ? <AdminPanel /> : <AdminGate onUnlock={() => setAdminUnlocked(true)} onCancel={() => setView('game')} />)}

      {/* The game view stays mounted (just hidden) while rules show, so an unfinished hand isn't lost. */}
      <div hidden={showRules}>
        <DailyBonus />
        <WeeklyChallenges />
        <section className="personal-games" aria-label={t('dashboard.title')}>
          <h2>{t('dashboard.title')}</h2>
          {([['dashboard.favourites', favourites], ['dashboard.recent', recent]] as const).map(([label, ids]) => (
            <div key={label}>
              <h3>{t(label)}</h3>
              {ids.length === 0 ? <p className="muted">{t(label === 'dashboard.favourites' ? 'dashboard.emptyFavourites' : 'dashboard.emptyRecent')}</p> : (
                <div className="game-nav">{ids.map((id) => {
                  const game = games.find((item) => item.id === id)!;
                  return <button key={id} onClick={() => selectGame(id)}>{game.name}</button>;
                })}</div>
              )}
            </div>
          ))}
          <button onClick={() => toggleFavourite(activeId)} aria-pressed={favourites.includes(activeId)} aria-label={t(favourites.includes(activeId) ? 'dashboard.remove' : 'dashboard.add', { name: active.name })}>
            {favourites.includes(activeId) ? '\u2605' : '\u2606'} {active.name}
          </button>
        </section>
        <GameNav
          games={games}
          activeId={activeId}
          onSelect={selectGame}
          filters={filters}
          onFiltersChange={setFilters}
          sort={sort}
          onSortChange={setSort}
        />

        <p className="blurb">{active.blurb}</p>
        <p className="facts">
          {[originLabel(active, t), factText(t, active.players), factText(t, active.type), factText(t, active.skill)].join(' · ')}
          {active.originNote && <span className="origin-note"> {active.originNote}</span>}
        </p>

        {/* Games stay mounted when hidden so an unfinished hand isn't lost when switching games. */}
        {GAMES.map(({ id, Component }) => (
          <div key={id} hidden={id !== activeId}>
            {id === 'slots' ? (
              <Slots ranked={{ userId: session.user.userId, token: session.idToken, active: activeId === id && view === 'game' && !profileTarget, onUnauthorized: endSession }} />
            ) : (
              <GameScope gameId={id}>
                {id === 'blackjack' ? (
                  <BlackjackModes key={session.user.userId} userId={session.user.userId} token={session.idToken}
                    active={activeId === id && view === 'game' && !profileTarget} onUnauthorized={endSession}
                    balance={balance} flushBalance={flush} reloadBalance={refresh}>
                    <Component />
                  </BlackjackModes>
                ) : id === 'landlord' ? (
                  <LandlordModes key={session.user.userId} userId={session.user.userId} token={session.idToken}
                    active={activeId === id && view === 'game' && !profileTarget} onUnauthorized={endSession}
                    balance={balance} flushBalance={flush} reloadBalance={refresh}>
                    <Component />
                  </LandlordModes>
                ) : id === 'speed' ? (
                  <SpeedModes key={session.user.userId} userId={session.user.userId} token={session.idToken}
                    active={activeId === id && view === 'game' && !profileTarget} onUnauthorized={endSession}
                    balance={balance} flushBalance={flush} reloadBalance={refresh}>
                    <Component />
                  </SpeedModes>
                ) : <Component />}
              </GameScope>
            )}
          </div>
        ))}
      </div>
    </div>
    </OpenPlayerProfile.Provider>
  );
}
