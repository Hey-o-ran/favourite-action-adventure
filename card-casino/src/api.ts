/** Client for the account API (battle-bricks-backliners). */
const BASE_URL: string = import.meta.env.VITE_API_URL ?? 'https://absent-attackers-api.haoran.cloud';

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly fields?: Record<string, string>,
    public readonly details?: Record<string, unknown>,
  ) {
    super(message);
  }
}

export interface RegisterRequest {
  displayName: string;
  email: string;
  password: string;
}
export interface RegisterResponse {
  userId: string;
  email: string;
  displayName: string;
  status: 'UNCONFIRMED';
}
export interface ConfirmRequest {
  email: string;
  code: string;
}
export interface ConfirmResponse {
  email: string;
  status: 'CONFIRMED';
}
export interface LoginRequest {
  email: string;
  password: string;
}
export interface LoginResponse {
  idToken: string;
  /** Seconds until the token expires. */
  expiresIn: number;
  user: { userId: string; email: string; displayName: string; isAdmin: boolean };
}
/** What a ban tells the player: why, and until when. */
export interface BanDetails {
  title: string;
  description: string;
  /** When the ban ends, as a date and time. */
  until: string;
}
/** A ban as the admin sees it in the list. */
export interface Ban extends BanDetails {
  userId: string;
  displayName: string;
  bannedAt: string;
  bannedBy: string;
}

let bannedHandler: ((ban: BanDetails) => void) | null = null;
/** Called when any request is refused because the player is banned, so the screen can show the ban whatever they were doing. */
export const setBannedHandler = (handler: ((ban: BanDetails) => void) | null) => {
  bannedHandler = handler;
};
const asBanDetails = (details: Record<string, unknown> | undefined): BanDetails | null =>
  details && typeof details.title === 'string' && typeof details.description === 'string' && typeof details.until === 'string'
    ? { title: details.title, description: details.description, until: details.until }
    : null;
/** The ban an error carries, if it is the "banned" error. */
export const banOf = (err: unknown): BanDetails | null => (err instanceof ApiError && err.code === 'BANNED' ? asBanDetails(err.details) : null);

interface ErrorBody {
  error?: { code?: string; message?: string; fields?: Record<string, string>; details?: Record<string, unknown> };
}

interface RequestOptions {
  /** Lets the request finish even if the page is being closed. */
  keepalive?: boolean;
}

async function request<T>(
  method: 'GET' | 'POST' | 'PUT',
  path: string,
  body?: unknown,
  token?: string,
  options: RequestOptions = {},
): Promise<T | undefined> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (token) headers.authorization = `Bearer ${token}`;

  let res: Response;
  let text: string;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      keepalive: options.keepalive,
    });
    text = await res.text();
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Could not reach the server');
  }

  let data: unknown;
  try {
    data = text ? JSON.parse(text) : undefined;
  } catch {
    data = undefined;
  }
  if (!res.ok) {
    const err = (data as ErrorBody | undefined)?.error;
    // API Gateway rejects a missing/expired token itself, with a body that has no `error`.
    const code = err?.code ?? (res.status === 401 ? 'UNAUTHORIZED' : 'UNKNOWN');
    const failure = new ApiError(res.status, code, err?.message ?? 'Request failed', err?.fields, err?.details);
    const ban = banOf(failure);
    if (ban) bannedHandler?.(ban);
    throw failure;
  }
  return data as T | undefined;
}

export const registerUser = async (req: RegisterRequest) => (await request<RegisterResponse>('POST', '/v1/users', req))!;
export const confirmUser = async (req: ConfirmRequest) =>
  (await request<ConfirmResponse>('POST', '/v1/users/confirm', req))!;
export const resendCode = async (req: { email: string }) => {
  await request('POST', '/v1/users/resend-code', req);
};
export const forgotPassword = async (req: { email: string }) => {
  await request('POST', '/v1/users/forgot-password', req);
};
export const resetPassword = async (req: { email: string; code: string; password: string }) => {
  await request('POST', '/v1/users/reset-password', req);
};
export const login = async (req: LoginRequest) => (await request<LoginResponse>('POST', '/v1/auth/login', req))!;

/** Bans a player for a while. The player is shown the title and description. */
export const banUser = async (token: string, userId: string, req: { title: string; description: string; durationMinutes: number }) =>
  (await request<{ ban: Ban }>('POST', `/v1/admin/users/${encodeURIComponent(userId)}/ban`, req, token))!;
export const liftBan = async (token: string, userId: string) =>
  (await request<{ lifted: boolean }>('POST', `/v1/admin/users/${encodeURIComponent(userId)}/unban`, undefined, token))!;
export const listBans = async (token: string) => (await request<{ bans: Ban[] }>('GET', '/v1/admin/bans', undefined, token))!;

/** An active player the admin can give coins to. */
export interface FoundUser {
  userId: string;
  email: string;
  displayName: string;
  balance: number;
}
export const searchUsers = async (token: string, term: string) =>
  (await request<{ users: FoundUser[]; truncated: boolean }>(
    'GET',
    `/v1/admin/users/search?q=${encodeURIComponent(term)}`,
    undefined,
    token,
  ))!;
/** A positive amount gives coins, a negative one takes them away. */
export const giveCoins = async (token: string, userId: string, amount: number) =>
  (await request<{ userId: string; amount: number; balance: number; version: number }>(
    'POST',
    `/v1/admin/users/${encodeURIComponent(userId)}/coins`,
    { amount },
    token,
  ))!;

/** A message to the player, such as "250 coins have been sent to you by <admin>". */
export interface CoinNotice {
  senderProfileId?: string;
  noticeId: string;
  /** Positive when coins were sent, negative when they were removed. */
  amount: number;
  senderDisplayName: string;
  createdAt: string;
}
export const listNotices = async (token: string) =>
  (await request<{ notices: CoinNotice[]; pendingInvites?: number; pendingFriendRequests?: number }>('GET', '/v1/me/notices', undefined, token))!;
export const dismissNotice = async (token: string, noticeId: string) => {
  await request('POST', `/v1/me/notices/${encodeURIComponent(noticeId)}/dismiss`, undefined, token);
};

/** An "admin abuse" event: the admin starts it and every player is told about it. */
export type AbuseEventType = 'FREE_COINS' | 'UNLOSEABLE';
export interface AbuseEvent {
  eventId: string;
  type: AbuseEventType;
  title: string;
  message: string;
  /** Coins given to each player, for FREE_COINS events. */
  amount?: number;
  startedAt: string;
  expiresAt: string;
  /** The admin who started it. The screen shows a blue check next to the name. Absent on older events. */
  announcedBy?: { displayName: string; verified: true };
}
export interface StartEventRequest {
  type: AbuseEventType;
  /** FREE_COINS only. */
  amount?: number;
  durationMinutes?: number;
}

export const startEvent = async (token: string, req: StartEventRequest) =>
  (await request<{ event: AbuseEvent }>('POST', '/v1/admin/events', req, token))!;
export const listActiveEvents = async (token: string) =>
  (await request<{ events: AbuseEvent[] }>('GET', '/v1/events/active', undefined, token))!;
/** `claimed` is true only the first time this player claims this event, so apply its effect only then. */
export const claimEvent = async (token: string, eventId: string) =>
  (await request<{ eventId: string; claimed: boolean }>('POST', `/v1/events/${encodeURIComponent(eventId)}/claim`, undefined, token))!;

export interface BalanceResponse {
  balance: number;
  /** Changes on every save; send it back so a stale save is rejected. */
  version: number;
}

export const getBalance = async (token: string) =>
  (await request<BalanceResponse>('GET', '/v1/me/balance', undefined, token))!;
export const saveBalance = async (token: string, req: BalanceResponse, options?: RequestOptions) =>
  (await request<BalanceResponse>('PUT', '/v1/me/balance', req, token, options))!;

export interface RankedSpin extends BalanceResponse {
  stops: [number, number, number];
  bet: number;
  returned: number;
}
export interface DailyBonusStatus {
  claimedToday: boolean;
  streak: number;
  /** The coins the next claim pays. */
  nextReward: number;
  /** When the next claim opens, as an ISO time. */
  nextClaimAt: string;
}
export const getDailyBonus = async (token: string) => (await request<DailyBonusStatus>('GET', '/v1/me/daily-bonus', undefined, token))!;
/** One of this week's challenges. The server picks them and counts the progress. */
export interface Challenge {
  id: string;
  /** English only. The screen words each challenge itself from the fields below, so both languages read well. */
  title: string;
  measure: 'seconds' | 'wins';
  /** Only this game counts. Any game when absent. */
  game?: string;
  target: number;
  /** Practice coins, paid once. */
  reward: number;
  progress: number;
  complete: boolean;
  claimed: boolean;
}
export interface ChallengesResponse {
  /** The Monday (UTC) the week started. */
  week: string;
  /** When the week ends, as an ISO time. */
  endsAt: string;
  challenges: Challenge[];
}
export const getChallenges = async (token: string) => (await request<ChallengesResponse>('GET', '/v1/me/challenges', undefined, token))!;
export const claimChallenge = async (token: string, id: string) =>
  (await request<{ challenge: Challenge; amount: number; balance: number; version: number }>(
    'POST',
    `/v1/me/challenges/${encodeURIComponent(id)}/claim`,
    undefined,
    token,
  ))!;

export const claimDailyBonus = async (token: string) =>
  (await request<DailyBonusStatus & { amount: number; balance: number; version: number }>('POST', '/v1/me/daily-bonus/claim', undefined, token))!;
export const getRankedBalance = async (token: string) =>
  (await request<BalanceResponse>('GET', '/v1/me/ranked-balance', undefined, token))!;
export const spinRankedSlots = async (token: string, spin: { bet: number; spinId: string }) =>
  (await request<RankedSpin>('POST', '/v1/me/slots/spin', spin, token))!;

export type GameResult = 'win' | 'draw' | 'loss';
/** A finished game and/or some seconds of play, for the player's stats. */
export interface StatsReport {
  game: string;
  result?: GameResult;
  seconds?: number;
}
export const recordStats = async (token: string, report: StatsReport) =>
  (await request<{ resultRecorded: boolean; secondsCredited: number }>('POST', '/v1/me/stats', report, token))!;

/** The signed-in player's own practice stats, plus their daily bonus streaks (for the badges). */
export interface MyStats extends PlayerStats {
  streaks: { current: number; longest: number };
}
export const getMyStats = async (token: string) => (await request<MyStats>('GET', '/v1/me/stats', undefined, token))!;

/** One line of the leaderboard: a player's rank, name and coins. Never an email or account id. */
export interface LeaderboardEntry {
  profileId?: string;
  rank: number;
  displayName: string;
  coins: number;
  /** True for admins, who get a blue check next to their name. */
  verified?: boolean;
  /** Wins, draws, losses and play time for the chosen period. Missing from an older server, which has no stats yet. */
  stats?: PlayerStats;
}
export interface PlayerProfileData {
  displayName: string;
  createdAt: string;
  lastSeenAt: string | null;
  /** The badge ids the player has earned. Missing from an older server. */
  badges?: string[];
}

export const getPlayerProfile = async (token: string, userId: string) =>
  (await request<PlayerProfileData>('GET', `/v1/users/${encodeURIComponent(userId)}/profile`, undefined, token))!;

export const getPublicPlayerProfile = async (token: string, profileId: string) =>
  (await request<PlayerProfileData>('GET', `/v1/profiles/${encodeURIComponent(profileId)}`, undefined, token))!;

export interface LeaderboardResponse {
  /** The top players, best first. */
  entries: LeaderboardEntry[];
  /** The caller's own place, even outside the top. Absent if the caller is not an approved player. */
  you?: LeaderboardEntry;
  /** How many approved players there are in all. */
  total: number;
}

/** The coins players won from games (not their balance), and the Landlord boards. Same shape for all of them. */
export type WinningsPeriod = 'week' | 'all';
export type WinningsWallet = 'practice' | 'ranked';
export type LandlordBoardBy = 'coins' | 'wins';
export interface WinningsEntry {
  rank: number;
  displayName: string;
  /** Net coins won in the period (can be negative), or hands won on the Landlord wins board. */
  won: number;
  verified?: boolean;
}
export interface WinningsBoardResponse {
  period: WinningsPeriod;
  wallet: WinningsWallet | 'landlord';
  /** The Monday (UTC) the week started, like 2026-12-07. Only for the weekly boards. */
  weekOf?: string;
  entries: WinningsEntry[];
  /** The caller's own place, even outside the top. Absent if they have nothing on the board. */
  you?: WinningsEntry;
  total: number;
}

export const getWinningsBoard = async (token: string, period: WinningsPeriod = 'week', wallet: WinningsWallet = 'practice') =>
  (await request<WinningsBoardResponse>('GET', `/v1/leaderboard/winnings?period=${period}&wallet=${wallet}`, undefined, token))!;
export const getLandlordBoard = async (token: string, period: WinningsPeriod = 'week', by: LandlordBoardBy = 'coins') =>
  (await request<WinningsBoardResponse>('GET', `/v1/leaderboard/landlord?period=${period}&by=${by}`, undefined, token))!;

// ---- The admin's player log, and big wins

/** What a log entry is about. */
export type LogType = 'balance' | 'login' | 'adminCoins' | 'account' | 'event' | 'win' | 'dailyBonus';
export interface LogEntry {
  logId: string;
  type: LogType;
  /** When it happened, as an ISO time. */
  createdAt: string;
  /** What the entry says. Which fields there are depends on `type`. */
  details: Record<string, unknown>;
}
/** An account the admin can look at, in any state. */
export interface LogAccount {
  userId: string;
  email: string;
  displayName: string;
  status: 'UNCONFIRMED' | 'PENDING' | 'ACTIVE';
}
export const searchLogAccounts = async (token: string, term: string) =>
  (await request<{ users: LogAccount[]; truncated: boolean }>('GET', `/v1/admin/log/search?q=${encodeURIComponent(term)}`, undefined, token))!;
/** `next` is the marker to pass as `before` to read the page after this one. It is missing on the last page. */
export const getPlayerLog = async (token: string, userId: string, options: { type?: LogType; before?: string } = {}) => {
  const query = new URLSearchParams();
  if (options.type) query.set('type', options.type);
  if (options.before) query.set('before', options.before);
  const suffix = query.toString() ? `?${query}` : '';
  return (await request<{ entries: LogEntry[]; next?: string }>('GET', `/v1/admin/log/${encodeURIComponent(userId)}${suffix}`, undefined, token))!;
};

/** The rare wins that are announced. */
export type WinKind =
  | 'royalFlush'
  | 'straightFlush'
  | 'slotsJackpot'
  | 'rouletteNumber'
  | 'blackjack'
  | 'landlordSpring'
  | 'landlordRocket'
  | 'higherLowerJackpot'
  | 'holdemRoyalFlush'
  | 'holdemStraightFlush'
  | 'ginGin'
  | 'bigWin';
export interface WinReportBody {
  win: WinKind;
  /** The coins won on top of the bet. */
  prize: number;
  bet?: number;
}
/** `announced` is false when the balance did not back the win, or the player announced something a moment ago. */
export const reportWin = async (token: string, body: WinReportBody) =>
  (await request<{ confirmed: boolean; announced: boolean }>('POST', '/v1/me/wins', body, token))!;
export interface WinAnnouncement {
  profileId?: string;
  announcementId: string;
  displayName: string;
  verified: boolean;
  win: WinKind;
  prize: number;
  createdAt: string;
}
export const listWinAnnouncements = async (token: string) =>
  (await request<{ announcements: WinAnnouncement[] }>('GET', '/v1/announcements?wallet=ranked', undefined, token))!;

/** Wins, draws, losses and seconds of play in one game. */
export interface GameStats {
  game: string;
  wins: number;
  draws: number;
  losses: number;
  seconds: number;
}
export interface PlayerStats {
  wins: number;
  draws: number;
  losses: number;
  seconds: number;
  /** Only the games that were played, the most played first. */
  games: GameStats[];
}
/** Which days the stats cover: today or this month (both UTC), or everything. */
export type LeaderboardPeriod = 'day' | 'month' | 'all';

export const getLeaderboard = async (token: string, period: LeaderboardPeriod = 'all') =>
  (await request<LeaderboardResponse>('GET', `/v1/leaderboard?period=${period}&wallet=ranked`, undefined, token))!;

/** Display-name settings and the authoritative result of a name change. */
export interface DisplayNameSettings {
  displayName: string;
  cost: number;
  nextChangeAt: string | null;
}
export interface DisplayNameChange extends DisplayNameSettings {
  balance: number;
  version: number;
}
export const getDisplayName = async (token: string): Promise<DisplayNameSettings> =>
  (await request<DisplayNameSettings>('GET', '/v1/me/display-name', undefined, token))!;
export const changeDisplayName = async (token: string, displayName: string): Promise<DisplayNameChange> =>
  (await request<DisplayNameChange>('PUT', '/v1/me/display-name', { displayName }, token))!;

export type PrivateBlackjackMode = 'dealer' | 'competitive';
export type PrivateBlackjackAction = 'start' | 'hit' | 'stand' | 'double' | 'split';
type BlackjackCard = { rank: string; suit: import('./cards').Suit };
export type PrivateBlackjackHand = {
  cards: BlackjackCard[];
  result?: 'blackjack' | 'win' | 'push' | 'lose' | 'bust';
};
/** How a room ended. 'refunded' and 'split' return each stake; 'won' and 'forfeit' pay the whole pot to `winner`. */
export type PrivateBlackjackSettlement = { outcome: 'won' | 'split' | 'forfeit' | 'refunded'; winner?: string };
/** The practice-coin stake each player puts in a competitive room: a whole number in this range, or 0 for free play. */
export const MIN_BLACKJACK_STAKE = 10;
export const MAX_BLACKJACK_STAKE = 10_000;
export interface PrivateBlackjackRoom {
  code: string;
  host: string;
  guest?: string;
  /** The host's and the guest's display names, in that order. Missing from an older server, and rooms made before names existed say "Player". */
  playerNames?: string[];
  mode: PrivateBlackjackMode;
  expiresAt: number;
  /** Practice coins each player put in. 0 for a free room. */
  stake?: number;
  settlement?: PrivateBlackjackSettlement;
  /** While a match is live: the user id of the player who must act, and when the other player may claim the win (milliseconds since 1970). Left out otherwise. */
  awaiting?: string;
  claimableAt?: number;
  version?: number;
  roundNumber?: number;
  scores?: [number, number];
  complete?: boolean;
  round?: {
    dealer: BlackjackCard[];
    players: [PrivateBlackjackHand[], PrivateBlackjackHand[]];
    turn: 0 | 1;
    hand: number;
    over: boolean;
  };
}

const blackjackRoomsPath = '/v1/blackjack/rooms';
const blackjackRoomPath = (code: string) => blackjackRoomsPath + '/' + encodeURIComponent(code);

/** A free room sends no stake. A staked room takes the host's stake from the practice wallet straight away. */
export const createPrivateBlackjackRoom = async (token: string, mode: PrivateBlackjackMode, stake = 0) =>
  (await request<PrivateBlackjackRoom>('POST', blackjackRoomsPath, stake > 0 ? { mode, stake } : { mode }, token))!;

/** What an invite shows before anyone joins. `joined` is true if the caller already holds the guest seat. */
export interface PrivateBlackjackPreview {
  code: string;
  mode: PrivateBlackjackMode;
  /** Practice coins each player puts in. 0 for a free room. */
  stake: number;
  expiresAt: number;
  joined: boolean;
}

/** Looks at an invite without joining or paying. Fails with 404 for a room that cannot be joined. Throttled, so call it on demand. */
export const previewPrivateBlackjackRoom = async (token: string, code: string) =>
  (await request<PrivateBlackjackPreview>('GET', blackjackRoomPath(code) + '/preview', undefined, token))!;

export const joinPrivateBlackjackRoom = async (token: string, code: string) =>
  (await request<PrivateBlackjackRoom>('POST', blackjackRoomPath(code) + '/join', undefined, token))!;

export const getPrivateBlackjackRoom = async (token: string, code: string) =>
  (await request<PrivateBlackjackRoom>('GET', blackjackRoomPath(code), undefined, token))!;

export const playPrivateBlackjack = async (token: string, code: string, version: number, action: PrivateBlackjackAction) =>
  (await request<PrivateBlackjackRoom>('POST', blackjackRoomPath(code) + '/actions', { version, action }, token))!;

/** Before the first round a guest gets their stake back and a host closes the room. Mid-match, leaving forfeits. */
export const leavePrivateBlackjackRoom = async (token: string, code: string) =>
  (await request<PrivateBlackjackRoom>('POST', blackjackRoomPath(code) + '/leave', undefined, token))!;

/** Takes the pot when the other player has been idle on their move for two minutes; earlier, it fails with TOO_EARLY. */
export const claimPrivateBlackjackForfeit = async (token: string, code: string) =>
  (await request<PrivateBlackjackRoom>('POST', blackjackRoomPath(code) + '/claim-forfeit', undefined, token))!;

/** When a TOO_EARLY claim could be made (milliseconds since 1970), or undefined if the error says nothing. */
export const claimableAtOf = (err: unknown): number | undefined =>
  err instanceof ApiError && err.code === 'TOO_EARLY' && typeof err.details?.claimableAt === 'number' ? err.details.claimableAt : undefined;


/*
 * Landlord rooms: three players, a room code, practice-coin stakes held by the server. The server deals, checks every play
 * with the standard rules and settles the money. These are the shapes it sends and the calls that go with them.
 */

/** A card as the server writes it: rank then suit letter ('3S', '10H', 'AD'), or 'SJ' / 'BJ' for the jokers. */
export type LandlordCardId = string;
export type LandlordBid = 1 | 2 | 3;

/** How a room ended. 'refunded' returns every held amount, 'played' settles the hand, 'forfeit' gives the quitter's to the other two. */
export type LandlordSettlement =
  | { outcome: 'refunded' }
  | { outcome: 'played'; winner: 'landlord' | 'farmers'; multiplier: number }
  | { outcome: 'forfeit'; forfeitedBy: string };

export interface LandlordGameView {
  phase: 'bidding' | 'playing' | 'over';
  /** The caller's own cards. */
  hand: LandlordCardId[];
  /** How many cards each seat holds. */
  cardCounts: number[];
  /** The three extra cards. Left out while bidding. */
  bottom?: LandlordCardId[];
  /** Every seat's cards. Only once the hand is over. */
  hands?: LandlordCardId[][];
  /** The seat whose turn it is. */
  turn: number;
  /** What each seat said while bidding: a bid, 'pass', or null for nothing yet. */
  bids: (LandlordBid | 'pass' | null)[];
  bid?: LandlordBid;
  landlord?: number;
  /** The play to beat: the seat that made it, its cards and the server's name for the combination. */
  trick?: { by: number; cards: LandlordCardId[]; type: string };
  bombs: number;
  multiplier: number;
  redeals: number;
  result?: { winner: 'landlord' | 'farmers'; spring: boolean; multiplier: number };
}

/** A room as one player sees it. Players are account ids; the host is seat 0. */
export interface LandlordRoomView {
  code: string;
  host: string;
  players: string[];
  /** Display names in seat order, like `players`. Bots say "Bot", and a room made before names existed says "Player". Missing from an older server. */
  playerNames?: string[];
  /** The caller's seat, or -1 if they are not in the room. */
  seat: number;
  /** Practice coins per point. 0 for a free room. */
  stake: number;
  /** What each player has held until the game ends. 0 for a free room. */
  escrow: number;
  expiresAt: number;
  version: number;
  settlement?: LandlordSettlement;
  /** While a hand is live: the account id of the player who must act, and when the others may claim the win (milliseconds since 1970). */
  awaiting?: string;
  claimableAt?: number;
  game?: LandlordGameView;
}

/** What an invite shows before anyone joins. Fails with 404 for a room that cannot be joined (full, started, over, or your own). */
export interface LandlordPreview {
  code: string;
  stake: number;
  escrow: number;
  seatsTaken: number;
  expiresAt: number;
  /** True if the caller already holds a seat. */
  joined: boolean;
}

export type LandlordAction =
  /** `fillWithBots`: the host starts with one or two humans and server bots take the empty seats. They stake nothing. */
  | { action: 'start'; fillWithBots?: boolean }
  | { action: 'bid'; bid: LandlordBid }
  | { action: 'pass' }
  | { action: 'play'; cards: LandlordCardId[] };

const landlordRoomsPath = '/v1/landlord/rooms';
const landlordRoomPath = (code: string) => landlordRoomsPath + '/' + encodeURIComponent(code);

/** A free room sends no stake. A staked room holds the host's amount (24 times the stake) straight away. */
export const createLandlordRoom = async (token: string, stake = 0) =>
  (await request<LandlordRoomView>('POST', landlordRoomsPath, stake > 0 ? { stake } : {}, token))!;

/** Looks at an invite without joining or paying. Throttled, so call it on demand. */
export const previewLandlordRoom = async (token: string, code: string) =>
  (await request<LandlordPreview>('GET', landlordRoomPath(code) + '/preview', undefined, token))!;

export const joinLandlordRoom = async (token: string, code: string) =>
  (await request<LandlordRoomView>('POST', landlordRoomPath(code) + '/join', undefined, token))!;

export const getLandlordRoom = async (token: string, code: string) =>
  (await request<LandlordRoomView>('GET', landlordRoomPath(code), undefined, token))!;

/** Fails with VERSION_CONFLICT if the room moved on, ILLEGAL_MOVE for a play the rules refuse, NOT_ENOUGH_COINS if a staked seat is short. */
export const actInLandlordRoom = async (token: string, code: string, version: number, action: LandlordAction) =>
  (await request<LandlordRoomView>('POST', landlordRoomPath(code) + '/actions', { version, ...action }, token))!;

/** Before the deal a guest gets their coins back and a host closes the room. After it, leaving forfeits the held amount. */
export const leaveLandlordRoom = async (token: string, code: string) =>
  (await request<LandlordRoomView>('POST', landlordRoomPath(code) + '/leave', undefined, token))!;

/** Ends the match in the caller's favour when the player who must act has been idle for two minutes; earlier, it fails with TOO_EARLY. */
export const claimLandlordForfeit = async (token: string, code: string) =>
  (await request<LandlordRoomView>('POST', landlordRoomPath(code) + '/claim-forfeit', undefined, token))!;

/**
 * Speed rooms: two players race to empty their stock, with practice-coin stakes held by the server. Joining deals the
 * match. Every move is checked by the server, so a move that lost the race fails with ILLEGAL_MOVE.
 */
export interface SpeedCard { id: number; rank: number; suit: number }
export interface SpeedMatchView {
  version: number;
  /** Your cards left in the stock, your hand (face up to you), and what the other player has. */
  yourStock: number;
  yourHand: SpeedCard[];
  theirStock: number;
  theirHand: number;
  piles: SpeedCard[][];
  /** Cards no one has seen yet. */
  spare: number;
}
export interface SpeedRoomView {
  code: string;
  host: string;
  guest?: string;
  /** Display names in seat order: the host's, then the guest's once one joins. */
  playerNames: string[];
  /** Practice coins each player put in. 0 for a free room. */
  stake: number;
  expiresAt: number;
  settlement?: { outcome: 'won' | 'forfeit' | 'refunded'; winner?: string };
  /** The caller's seat: 0 for the host, 1 for the guest. */
  seat: 0 | 1;
  started: boolean;
  match?: SpeedMatchView;
}
export interface SpeedPreview { code: string; stake: number; expiresAt: number; joined: boolean }

const speedRoomsPath = '/v1/speed/rooms';
const speedRoomPath = (code: string) => speedRoomsPath + '/' + encodeURIComponent(code);

/** A free room sends no stake. A staked room holds the host's stake straight away. */
export const createSpeedRoom = async (token: string, stake = 0) =>
  (await request<SpeedRoomView>('POST', speedRoomsPath, stake > 0 ? { stake } : {}, token))!;

/** Looks at an invite without joining or paying. Fails with 404 for a room that cannot be joined. */
export const previewSpeedRoom = async (token: string, code: string) =>
  (await request<SpeedPreview>('GET', speedRoomPath(code) + '/preview', undefined, token))!;

/** Joins as the guest: the stake is held and the race starts. */
export const joinSpeedRoom = async (token: string, code: string) =>
  (await request<SpeedRoomView>('POST', speedRoomPath(code) + '/join', undefined, token))!;

export const getSpeedRoom = async (token: string, code: string) =>
  (await request<SpeedRoomView>('GET', speedRoomPath(code), undefined, token))!;

/** Fails with ILLEGAL_MOVE if the card no longer fits that pile (the other player got there first). */
export const playSpeedCard = async (token: string, code: string, cardId: number, pileIndex: number) =>
  (await request<SpeedRoomView>('POST', speedRoomPath(code) + '/actions', { cardId, pileIndex }, token))!;

/** Before anyone has played, a guest gets the stake back and a host closes the room. After play starts, leaving forfeits. */
export const leaveSpeedRoom = async (token: string, code: string) =>
  (await request<SpeedRoomView>('POST', speedRoomPath(code) + '/leave', undefined, token))!;

/** One finished private blackjack match, from your side. Opponents are shown by display name only. */
export interface BlackjackMatch {
  /** When it ended, in milliseconds since 1970. */
  endedAt: number;
  mode: string;
  /** Practice coins each player put in. 0 for free play. */
  stake: number;
  opponent: string;
  result: 'win' | 'loss' | 'draw';
  outcome: 'won' | 'split' | 'forfeit' | 'refunded';
  scores: { you: number; opponent: number };
  rounds: number;
  /** Net practice coins: positive for a win, negative for a loss, 0 for free play and draws. */
  coins: number;
}
export interface BlackjackMatchPage {
  matches: BlackjackMatch[];
  /** Pass this back as the cursor for the next, older page. Absent on the last page. */
  next?: string;
}
/** Your record against one opponent. */
export interface BlackjackOpponent {
  opponent: string;
  matches: number;
  wins: number;
  losses: number;
  draws: number;
  /** Net practice coins won from them. */
  coins: number;
  lastPlayedAt: number;
}
export const getBlackjackMatches = async (token: string, cursor?: string) =>
  (await request<BlackjackMatchPage>('GET', '/v1/me/blackjack/matches' + (cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''), undefined, token))!;
export const getBlackjackOpponents = async (token: string) =>
  (await request<{ opponents: BlackjackOpponent[] }>('GET', '/v1/me/blackjack/opponents', undefined, token))!;

export type Wallet = 'practice' | 'ranked';

export interface WalletStatementPage {
  wallet: Wallet;
  entries: { id: string; at: string; before: number; after: number; change: number }[];
  next?: string;
  retentionDays: number;
  historyComplete: boolean;
}

export async function getWalletStatement(token: string, wallet: Wallet, before?: string) {
  const query = new URLSearchParams({ wallet });
  if (before) query.set('before', before);
  const page = await request<WalletStatementPage>('GET', '/v1/me/statement?' + query.toString(), undefined, token);
  if (!page || !Array.isArray(page.entries) || page.wallet !== wallet) {
    throw new ApiError(200, 'INVALID_RESPONSE', 'Invalid wallet statement');
  }
  return page;
}

/** The update awaiting this player's acknowledgement, if any. */
export interface PlayerUpdate { version: string; message: string }
export const getPlayerUpdate = async (token: string) =>
  (await request<{ update: PlayerUpdate | null }>('GET', '/v1/me/update', undefined, token))!;
export const dismissPlayerUpdate = async (token: string, version: string) =>
  request<void>('POST', `/v1/me/update/${encodeURIComponent(version)}/dismiss`, undefined, token);

export type FriendState = 'incoming' | 'outgoing' | 'accepted';
export type FriendAction = 'send' | 'accept' | 'decline' | 'remove';
export interface FriendConnection { userId: string; state: FriendState }

export const getFriends = async (token: string) =>
  (await request<{ connections: FriendConnection[] }>('GET', '/v1/me/friends', undefined, token))!;
export const changeFriend = async (token: string, userId: string, action: FriendAction) => {
  await request('POST', '/v1/me/friends', { userId, action }, token);
};

export type CosmeticKind = 'cardFace' | 'cardBack' | 'tableTheme';
export interface Cosmetic { kind: CosmeticKind; id: string; level?: number; unlocked: boolean }
export interface Cosmetics { current: Partial<Record<CosmeticKind, string>>; level: number; items: Cosmetic[] }

export const getCosmetics = async (token: string) =>
  (await request<Cosmetics>('GET', '/v1/me/cosmetics', undefined, token))!;
export const chooseCosmetic = async (token: string, kind: CosmeticKind, id: string) => {
  await request('PUT', '/v1/me/cosmetics', { kind, id }, token);
};

/** An invite to a friend's room, or to a rematch. `expiresAt` is in seconds since 1970. */
export type InviteGame = 'blackjack' | 'landlord' | 'speed';
export interface RoomInvite { game: InviteGame; code: string; from: string; fromName: string; stake: number; createdAt: string; expiresAt: number }

export const getInvites = async (token: string) =>
  (await request<{ invites: RoomInvite[] }>('GET', '/v1/me/invites', undefined, token))!;
export const sendInvite = async (token: string, friendId: string, game: InviteGame, code: string) => {
  await request('POST', '/v1/me/invites', { friendId, game, code }, token);
};
export const dismissInvite = async (token: string, game: InviteGame, code: string) => {
  await request('POST', `/v1/me/invites/${game}/${encodeURIComponent(code)}/dismiss`, undefined, token);
};
