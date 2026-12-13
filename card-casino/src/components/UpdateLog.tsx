import { useI18n } from '../i18n';
import { ZH_UPDATES } from '../i18n/zh-CN.updates';

interface Update {
  /** Names the update so its Chinese version in `i18n/zh-CN.updates.ts` can be found. */
  id: string;
  date: string;
  title: string;
  points: string[];
}

/**
 * Newest first. Written for kids, so keep it short, friendly and jargon-free. Add new updates at the top,
 * and add the same `id` with its Chinese text to `i18n/zh-CN.updates.ts` (a test checks that every one has it).
 */
export const UPDATES: Update[] = [
  { id: 'friend-request-bar', date: '13 December 2026', title: 'Friend requests at the top', points: [
    'A bar at the top of the screen tells you when someone has sent you a friend request. Open Friends from the menu to answer.',
  ] },
  { id: 'mahjong-four', date: '13 December 2026', title: 'Mahjong for four', points: [
    'Play a full game of Mahjong against three bots: draw a tile, discard one, and take tiles the others throw away.',
    'Make four sets and a pair to win. It is free to play, and the Rules page explains the tiles.',
  ] },
  { id: 'room-invites', date: '13 December 2026', title: 'Invite friends to a room', points: [
    'While you wait in a Landlord or private blackjack room, press Invite friend to ask a friend to join.',
    'Invites for you appear in the same game, on the screen where you create or join a room.',
    'A bar at the top of the screen tells you when an invite is waiting, wherever you are in the app.',
  ] },
  { id: 'shop', date: '11 December 2026', title: 'The shop', points: [
    'Open Shop from the menu to pick card fronts, card backs and table themes. Higher overall levels unlock more.',
    'Your choices are saved to your account, so they follow you to other devices.',
  ] },
  { id: 'speed-stakes', date: '11 December 2026', title: 'Speed with stakes', points: [
    'Speed now starts with a three-second countdown. Choose a stake first: win and you get it back plus the same again; lose and it goes to the bot.',
    'A wrong tap locks your cards for one second, so there is no spamming.',
  ] },
  { id: 'menu-page', date: '11 December 2026', title: 'A roomier menu', points: [
    'The Menu button now opens a full page, so every choice fits on small screens. Press Close to go back.',
  ] },
  { id: 'friends', date: '10 December 2026', title: 'Friends', points: [
    'Open Friends from the menu to add players, answer requests and see your friends.',
    'To add someone, ask them for their player ID and send them a request.',
  ] },
  { id: 'weekly-challenges', date: '9 December 2026', title: 'Weekly challenges', points: [
    'Three new challenges every week, the same for everyone: one for play time and two for wins.',
    'Finish one and press Claim to get practice coins. The panel is under the daily bonus and shows how long is left.',
  ] },
  { id: 'leaderboard-tabs', date: '9 December 2026', title: 'Winnings and Landlord boards', points: [
    'The leaderboard has two new tabs. Winnings ranks players by the coins they have won from games, this week or all time, for practice or ranked coins.',
    'The Landlord tab ranks players by coins or hands won in Landlord with friends. Only games played from now on count.',
  ] },
  { id: 'profile-badges', date: '9 December 2026', title: 'Badges on player profiles', points: [
    "Open another player's profile to see the badges they have earned.",
  ] },
  { id: 'snake-more-modes', date: '9 December 2026', title: 'Six more Snake modes', points: [
    'Snake has six more modes under Mode in the game settings: Twin, Winged, Yin Yang, Peaceful, Statue and Cactus.',
    'Twin swaps your head and tail when you eat. Winged fruit hops around. Yin Yang adds a second snake that copies you the other way. Peaceful cannot end the game. Statue leaves stones. Cactus grows cacti.',
    'Each mode keeps its own best score.',
  ] },
  { id: 'room-names', date: '9 December 2026', title: 'Player names in rooms', points: [
    'Landlord and private blackjack rooms now show the other players by name instead of by where they sit.',
  ] },
  { id: 'blackjack-history', date: '9 December 2026', title: 'Blackjack history', points: [
    'Open Blackjack history from the menu to see your finished private matches: who you played, the score and the coins won or lost.',
    'It also shows your record against each player you have played.',
  ] },
  { id: 'snake-modes', date: '8 December 2026', title: 'Snake modes', points: [
    'Snake has three new modes. Pick one under Mode in the game settings.',
    'Portal: go into one portal and come out of the other. Poison: purple apples cut your snake and score nothing. Cheese: a piece of cheese appears now and then, worth 3 points.',
    'Each mode keeps its own best score.',
  ] },
  { id: 'landlord-friends', date: '6 December 2026', title: 'Play Landlord with friends', points: [
    'Open Landlord and choose Play with friends to start a room. Share the room code, and two friends can join.',
    'A room can be free, or have a stake. The coins are held until the game ends, then paid out.',
    'You need three players, or the host can start with bots in the empty seats. Bots stake no coins.',
  ] },
  { id: 'snake', date: '5 December 2026', title: 'Snake', points: [
    'Play Snake: eat fruit to grow longer, and try not to crash. It is free, so there are no coins.',
    'Choose the speed, board size, how much fruit there is and whether the walls are solid. Each mix has its own best score.',
    'Change the keys to whatever you like, or swipe on the board on a phone.',
  ] },
  { id: 'badges', date: '5 December 2026', title: 'Badges', points: [
    "Earn badges by playing: try different games, win rounds, play for hours in total, and claim the daily bonus on several days in a row.",
    "See yours on your own profile by tapping your name at the top of the page. New ones are marked New.",
  ] },
  { id: 'bank-statement', date: '3 December 2026', title: 'Bank statement', points: [
    'Open Bank statement from the menu to see recent changes to your coins, with the date and balance after each one. Old entries expire after a while.',
    'Switch between your practice coins and ranked coins. Nothing is moved or exchanged.',
  ] },
  { id: 'display-name', date: '2 December 2026', title: 'Change your display name', points: [
    'Open Change display name from the menu to pick a new name. Other players see your new name.',
    'Names must be 3 to 20 characters, and they must be different from names other players already use.',
  ] },
  { id: 'player-profiles', date: '2 December 2026', title: 'Player profiles', points: [
    "Tap a player's name on the leaderboard or in announcements to open their profile.",
    'A profile shows when they joined, when they were last online, and whether they are online now.',
  ] },
  { id: 'landlord-tutorial', date: "2 December 2026", title: "Try the Landlord tutorial",
    points: ["Practise leading with one card, beating a pair and passing in a short guided hand. The tutorial uses no coins."] },
  { id: 'daily-bonus', date: '1 December 2026', title: 'Daily bonus', points: [
    'Claim a daily bonus of practice coins once a day with the button on the game screen.',
    'The streak shows how many days in a row you have claimed it.',
  ] },
  { id: 'forgot-password', date: '1 December 2026', title: 'Forgot your password?', points: [
    'Tap Forgot password? on the login screen. We email a 6-digit code, then you choose a new password.',
    'Your new password needs at least 8 characters, including a letter and a number.',
  ] },
  { id: 'card-appearance', date: '29 November 2026', title: 'Card appearance', points: [
    'Open Card appearance from the menu to choose the look of card fronts and card backs, with a preview.',
    'Your choice is saved on this device only.',
  ] },
  { id: 'private-stakes', date: '26 November 2026', title: 'Stakes in private blackjack', points: [
    'Private blackjack rooms can have a stake of 10 to 10,000 practice coins each, or be played for free.',
    'The winner takes the whole pot. If you leave a staked match, you lose it and the other player takes the pot.',
  ] },
  {
    id: 'game-guides',
    date: '22 November 2026',
    title: 'Game guides and easier navigation',
    points: [
      'Turn on the guides in Blackjack and Higher or Lower for help with what to do next.',
      'The game navigation is easier to use on smaller screens.',
    ],
  },
  {
    id: 'ranked-slots',
    date: '20 November 2026',
    title: 'Ranked Slots',
    points: [
      'Slots now has ranked play with a separate ranked coin balance. The server handles each spin and can recover an interrupted spin.',
      'Unloseable protection applies to practice games.',
    ],
  },
  { id: 'shengji', date: '20 November 2026', title: 'Shengji is here!', points: [
    'Play Shengji (80 Points) with a robot partner against two other robots. Declare trump, choose the kitty and work together to win tricks.',
    'Find Shengji in the game picker and read its rules to learn about pairs, tractors and scoring.',
  ] },
  { id: 'landlord-shortcuts', date: '19 November 2026', title: 'Landlord and game shortcuts', points: [
    'Play Landlord (Dou Dizhu) against two robots. Bid to be the landlord, then try to empty your hand before the other side.',
    'Mark games as favourites and find recently played games from the game picker.',
  ] },
  { id: 'leaderboard-stats', date: '16 November 2026', title: 'More leaderboard stats', points: [
    'The leaderboard now shows win rates and time played. Open player stats to see a breakdown by game.',
  ] },
  {
    id: 'language-switch',
    date: '16 November 2026',
    title: 'Choose your language',
    points: [
      'Choose British English or Simplified Chinese from the menu. Games, rules and the leaderboard appear in your chosen language.',
    ],
  },
  { id: 'finder-options', date: '16 November 2026', title: 'More ways to find a game', points: [
    'Sort games alphabetically or put the shortest games first. You can also filter by how hard a game is to learn.',
  ] },
  {
    id: 'big-wins',
    date: '16 November 2026',
    title: 'Big wins for everyone to see!',
    points: [
      'When someone hits something super rare, like a royal flush, three Glabbers in the slots, a single number in Roulette or a Blackjack, a banner pops up at the top for everyone: who did it, and how many coins they won.',
      'Any win of 50 times your bet or more shows up too. Banners appear within a few seconds, you can close them with the little x, and you only see each one once.',
      'The coins have to really be in your balance, and each player can have one banner a minute, so nobody can fake a big win.',
    ],
  },
  {
    id: 'glaggles',
    date: '15 November 2026',
    title: 'Glaggles in the slots!',
    points: [
      'The Slots machine has new faces! The fruit and the 7 are gone, and six round Glaggles from Glagglepedia have taken their place: the Giggler, Gazo, Gloober, Gembo, Gleeber and Glabber.',
      'Three Glabbers on the middle line is the jackpot! Nothing else changed. Every Glaggle pays exactly what the picture it replaced paid.',
      'You can see who pays what on the machine, and on the Rules page.',
    ],
  },
  {
    id: 'gin-settings',
    date: '15 November 2026',
    title: 'Settings for Gin Rummy',
    points: [
      'Gin Rummy now has a Settings button! Press it to change how your next match is played. It remembers your choices.',
      'Pick an Easy, Normal or Hard bot. The harder the bot, the more you win when you beat it: 1.5 times your bet on Easy, 2 times on Normal and 3 times on Hard.',
      'You can also choose a short or long match (first to 50 or 150), change when you are allowed to knock, or switch on double bonuses for gin and undercut.',
      'More games will get settings soon.',
    ],
  },
  {
    id: 'slots',
    date: '15 November 2026',
    title: 'Slots!',
    points: [
      'A brand new Slots machine! Choose your bet, press Spin, and watch the three reels stop one by one.',
      'Line up three of the same picture on the middle line to win. Three 7s is the jackpot and pays 100 times your bet!',
      'Two cherries pays too. You can see everything it pays on the machine, and on the Rules page.',
    ],
  },
  {
    id: 'roulette',
    date: '14 November 2026',
    title: 'Roulette, our first game without cards!',
    points: [
      'Roulette is here! Pick a chip, put it on the numbers and colours you like, then spin the wheel and watch where the ball lands.',
      'A single number pays 35 to 1. Betting on red or black pays 1 to 1. You can put lots of different bets down at once!',
      'There is also a new Category filter, so you can show just the card games or just the games without cards.',
    ],
  },
  {
    id: 'blue-check',
    date: '14 November 2026',
    title: 'The blue check',
    points: [
      'Admins now have a little blue check next to their name, like the verified mark on lots of websites.',
      'You will see it on the Leaderboard, and on the ADMIN ABUSE banner that shows who started it.',
      'If somebody tells you they are an admin but has no blue check, they are not!',
    ],
  },
  {
    id: 'menu',
    date: '14 November 2026',
    title: 'A tidy menu',
    points: [
      'All the buttons that used to sit along the top are now in one Menu button, right next to your coins.',
      'Press Menu to see What\'s new, the Leaderboard, the Rules and Log out. Press it again, or press anywhere else, to close it.',
    ],
  },
  {
    id: 'gin-rummy',
    date: '14 November 2026',
    title: 'Gin Rummy is here!',
    points: [
      'There is a new card game called Gin Rummy. You play against the bot, hand after hand, and the first one to reach 100 points wins the match.',
      'Collect your cards into sets (like three 7s) and runs (like 4, 5 and 6 of the same suit). The game groups them for you and shows how many points are left over.',
      'When you only have 10 points or fewer left over, you can knock to end the hand. Even better, use up every card and go gin for a big bonus!',
      'You bet once for the whole match. Win it and you get your bet back plus the same again. You can also read all the rules on the Rules page.',
    ],
  },
  {
    id: 'leaderboard',
    date: '13 November 2026',
    title: 'The Leaderboard!',
    points: [
      'There is a new Leaderboard button at the top. Press it to see the 10 players with the most coins, from the richest at number 1.',
      'Your own name is highlighted if you are on the list. If you are not in the top 10 yet, it tells you which place you are in and how many coins you have, so you know how far there is to climb.',
      'If two players have exactly the same number of coins, they share the same place.',
      'Only names and coins are shown. Nobody else can see your email.',
    ],
  },
  {
    id: 'accidental-moves',
    date: '13 November 2026',
    title: 'No more accidental moves',
    points: [
      'We found a sneaky problem in Blackjack, Red Dog and Higher or Lower. If you clicked the Deal, Deal again or Start button twice quickly, the second click landed on a new button in the same spot (like Stand) and played your hand before you could even look at your cards.',
      'Now the buttons for your next move stay switched off for a tiny moment after each new hand is dealt, just long enough for that extra click to do nothing. Then they switch on and you are in charge again.',
    ],
  },
  {
    id: 'admin-abuse',
    date: '13 November 2026',
    title: 'ADMIN ABUSE!',
    points: [
      'Surprise events are here! Sometimes the admin will start an ADMIN ABUSE event, and a bright banner will pop up at the very top of your screen to tell you what is happening.',
      'One event is free coins. Everyone playing gets a pile of coins added to their balance, all at once!',
      'Another event makes your next game unloseable. That means you cannot lose any coins on it. If you lose, you get your bet back. If you win, you keep your winnings as normal.',
      'Each event only lasts a few minutes, so keep an eye out. You will only get each event once.',
    ],
  },
  {
    id: 'all-in',
    date: '13 November 2026',
    title: "All in at the poker table",
    points: [
      'There is a new All in button when you play Texas Hold\'em. It bets as many coins as the table allows, all in one go!',
      'The button shows how many coins it will use. If you have the fewest coins, that is all of them. If you have more, the extra stays safe in your pile.',
      'The robots will not go all in on their own, but when you do, they think hard. They only call with a really good hand, otherwise they give up.',
      'Careful, it is a big gamble. If you win you could win lots of coins, and if you lose, they are gone.',
    ],
  },
  {
    id: 'smarter-robots',
    date: '13 November 2026',
    title: "Smarter robots and Hold'em rules",
    points: [
      'The poker robots grew up! They now look at their cards. They give up on bad hands, keep going with good ones, and raise when they have something great.',
      'They are honest, too: they never bluff. If a robot raises, it really has a good hand. Can you spot it?',
      "The Rules page now explains Texas Hold'em step by step, with a picture of how your two cards and the shared cards make a hand, and a list of the best hands.",
    ],
  },
  {
    id: 'holdem-early',
    date: '13 November 2026',
    title: "Texas Hold'em (early version)",
    points: [
      "A new poker game! You sit at a table with two robots. Everyone gets two secret cards, and five more cards are turned up in the middle for everyone to share. The best five-card hand wins all the coins in the middle.",
      'You sit down with 100 coins. When you leave the table, the coins you have left go back into your balance.',
      'This is an early version. The robots are very simple for now: they never give up and never raise. They will get smarter soon.',
      'The rules page for this game is coming in the next update.',
    ],
  },
  {
    id: 'sort-popularity',
    date: '13 November 2026',
    title: 'Sort by popularity',
    points: [
      'Next to the game finder there is now a Sort by box. Pick Most popular first and the games line up with the most loved ones at the front.',
      'We worked out how popular each game is by looking around, so it is our best guess and not an exact score. Solitaire and Blackjack are right at the top.',
      'Pick Default order to put the games back the way they were.',
    ],
  },
  {
    id: 'crazy-eights',
    date: '13 November 2026',
    title: 'Crazy Eights, and a game finder',
    points: [
      'A brand-new game: Crazy Eights! You play against a robot. Match the top card by its colour-and-shape (suit) or its number. Be first to run out of cards to win.',
      '8s are wild, which means they can be played any time. When you play one, you get to pick the suit that comes next.',
      'There is now a game finder at the top. Pick a country where a game was invented, how many players it has, what kind of game it is, or whether it is luck or skill. The list shrinks to just the games that fit.',
      'Press Clear filters to see every game again. The Rules page has the same finder.',
      'Each game now tells you where it comes from. Some games are so old that nobody is sure, and we say so!',
    ],
  },
  {
    id: 'rules-easier',
    date: '13 November 2026',
    title: 'Rules are easier to find',
    points: [
      'Now every game has its very own rules page, so you do not have to scroll past all the other games.',
      'Press Rules while you are playing a game and you will see the rules for that game straight away.',
      'Want to read about a different game? Tap its name at the top of the Rules page.',
    ],
  },
  {
    id: 'baccarat',
    date: '13 November 2026',
    title: 'Baccarat is here!',
    points: [
      'A new game where you do not play any cards at all. You just pick who you think will win and the cards do the rest.',
      'Choose Player, Banker or Tie. Whichever hand is closest to 9 wins. Face cards and 10s are worth zero, which is a funny rule!',
      'The Rules page explains it step by step, with a picture.',
    ],
  },
  {
    id: 'red-dog',
    date: '13 November 2026',
    title: 'Red Dog is here!',
    points: [
      'Two cards are dealt. You bet that a third card will land in between them, like a 6 between a 4 and a 9.',
      'The closer the two cards are, the bigger your prize, but the harder it is to win.',
      'After you see the cards, you can raise your bet if you feel lucky.',
      'There is a how-to-play picture and some tips on the Rules page.',
    ],
  },
  {
    id: 'fair-poker',
    date: '12 November 2026',
    title: 'Fairer Jacks or Better',
    points: [
      'Fixed a sneaky problem in Jacks or Better. The game used to keep the same pile of cards for lots of hands in a row, until it ran out.',
      'Now the cards get a brand-new shuffle every single time you press Deal, just like a real machine. No more mix-ups and no more twin cards!',
    ],
  },
  {
    id: 'online',
    date: '12 November 2026',
    title: 'The game is on the internet!',
    points: [
      'You can now play Card Casino on the web at chace.haoran.cloud. Anyone with the link can open it, on a computer, tablet or phone.',
      'We built a little robot helper. Every time a new update is ready, the robot puts the new version online all by itself. No one has to do it by hand.',
    ],
  },
  {
    id: 'rules-button',
    date: '12 November 2026',
    title: 'New Rules button',
    points: [
      'There is a new Rules button in the top right corner. Press it to see pictures and words that show you how to play every game.',
      'Each game also has tips, which are little hints to help you win more often.',
      'Your game is not lost when you look at the rules. Press Back to game and carry on right where you stopped.',
    ],
  },
  {
    id: 'opens',
    date: 'Before that',
    title: 'Card Casino opens!',
    points: [
      'Four games to play: Blackjack, Klondike Solitaire, Jacks or Better and Higher or Lower.',
      'You play with pretend coins, not real money. You pick how many coins to bet before each game.',
      'Run out of coins? You can claim some more and keep playing.',
    ],
  },
];

export function UpdateLog() {
  const { t, lang } = useI18n();
  return (
    <div className="updates">
      <h2>{t('menu.whatsNew')}</h2>
      {UPDATES.map((english) => {
        // In another language, an update with no translation yet is shown in English rather than left out.
        const u = lang === 'en-GB' ? english : (ZH_UPDATES[english.id] ?? english);
        return (
          <section className="update" key={english.id}>
            <p className="update-date">{u.date}</p>
            <h3>{u.title}</h3>
            <ul>
              {u.points.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
