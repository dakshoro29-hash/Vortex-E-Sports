import type {GameId} from '../shared/gameLogic';

export interface ControlMapping {
  action: string;
  keyboard: string;
  mouseTouch: string;
  tip: string;
}

export interface GameGuide {
  id: GameId;
  title: string;
  shortTitle: string;
  genre: 'Strategy' | 'Arcade' | 'Board';
  difficulty: 'Beginner' | 'Intermediate' | 'Tactical';
  duration: string;
  players: string;
  pacing: 'Turn-Based' | 'Real-Time';
  summary: string;
  originNote: string;
  image: string;
  imageAlt: string;
  fallbackBg: string;
  objective: string;
  rules: {title: string; detail: string}[];
  strategies: string[];
  commonMistakes: string[];
  controls: ControlMapping[];
  p1Label: string;
  p2Label: string;
  recommendedDrill: 'reaction' | 'navigation' | 'combo';
}

export const HERO_IMAGE = '/src/assets/images/hero_tabletop_arena_1798523428211.jpg';

export const GAME_CATALOG: GameGuide[] = [
  {
    id: 'connect4',
    title: 'Connect Four',
    shortTitle: 'Connect 4',
    genre: 'Strategy',
    difficulty: 'Beginner',
    duration: '3–6 min',
    players: '2 Players',
    pacing: 'Turn-Based',
    summary:
      'Drop ceramic discs down a seven-column vertical grid. Align four horizontally, vertically, or diagonally before your opponent does.',
    originNote: 'Popularized worldwide in 1974 and solved mathematically as a first-player win with optimal play.',
    image: '/src/assets/images/game_connect_four_1798523428756.jpg',
    imageAlt: 'Sculptural walnut wood Connect Four grid with vermilion and ivory discs',
    fallbackBg: 'from-amber-900 to-stone-800',
    objective: 'Connect four of your own discs in an unbroken line—across, down, or diagonally—before the board fills.',
    rules: [
      {title: 'Alternate Turns', detail: 'Vermilion moves first. Players drop exactly one disc per turn into any column that still has an empty slot.'},
      {title: 'Gravity Applies', detail: 'Discs fall straight to the lowest unoccupied row in the chosen column.'},
      {title: 'Four to Win', detail: 'The first player to connect four consecutive discs horizontally, vertically, or diagonally wins immediately.'},
      {title: 'Full Grid Draw', detail: 'If all 42 slots fill with no line of four, the round ends in a draw.'},
    ],
    strategies: [
      'Control the center column early—almost every winning horizontal and diagonal line passes through column 4.',
      'Build "even-odd" threats where you force your opponent to fill the square directly underneath your winning spot.',
      'Create a double threat (a 7-trap) so no matter which column your opponent blocks, your next turn wins.',
    ],
    commonMistakes: [
      'Stacking blindly on the outer edges where discs participate in far fewer possible four-in-a-row lines.',
      'Playing directly below an opponent’s open three-in-a-row and handing them the win.',
    ],
    controls: [
      {action: 'Move column cursor', keyboard: 'A / D or ← / →', mouseTouch: 'Hover column', tip: 'Highlight the target lane before dropping.'},
      {action: 'Drop disc', keyboard: 'Space / Enter', mouseTouch: 'Click / Tap column', tip: 'Drops immediately to the lowest open row.'},
      {action: 'Quick lane jump', keyboard: '1 – 7', mouseTouch: 'Tap column directly', tip: 'Fastest way to play with one hand.'},
    ],
    p1Label: 'Vermilion',
    p2Label: 'Ivory',
    recommendedDrill: 'combo',
  },
  {
    id: 'airpaddle',
    title: 'Air Paddle Duel',
    shortTitle: 'Air Paddle',
    genre: 'Arcade',
    difficulty: 'Beginner',
    duration: '2–4 min',
    players: '2 Players',
    pacing: 'Real-Time',
    summary:
      'A crisp real-time paddle duel built for reflex training and head-to-head online rallies. Deflect the puck at sharp angles to score seven points first.',
    originNote: 'Descended from the 1972 arcade classic that taught a generation how real-time digital input feels.',
    image: '/src/assets/images/game_air_paddle_1798523427704.jpg',
    imageAlt: 'Overhead view of a slate-teal and pale ash Air Paddle court with brushed aluminum strikers',
    fallbackBg: 'from-slate-800 to-teal-950',
    objective: 'Send the puck past your opponent’s paddle seven times while defending your own baseline.',
    rules: [
      {title: 'Live Serve', detail: 'Each point begins with a brief center serve countdown before the puck launches toward the last conceding player.'},
      {title: 'Angle Control', detail: 'Hitting near the center sends a flat return; hitting near either paddle edge bends the shot at a steep diagonal.'},
      {title: 'Rally Speed', detail: 'Every clean paddle return slightly accelerates the puck up to a fast maximum speed.'},
      {title: 'First to Seven', detail: 'A point scores when the puck crosses the opposite edge. First player to 7 points wins.'},
    ],
    strategies: [
      'Return to the vertical center of your goal line after every strike so you have equal reach up or down.',
      'Aim edge hits at the far corners rather than repeating flat straight shots.',
      'Watch the angle off the top and bottom walls early so you can intercept the rebound calmly.',
    ],
    commonMistakes: [
      'Chasing the puck all the way to a corner and leaving the opposite side wide open.',
      'Holding movement keys too late when the rally speeds up—short taps keep positioning crisp.',
    ],
    controls: [
      {action: 'Move paddle (Player 1)', keyboard: 'W / S', mouseTouch: 'Drag / Move pointer', tip: 'Smooth analog control with mouse or touch.'},
      {action: 'Move paddle (Player 2 / Solo)', keyboard: '↑ / ↓', mouseTouch: 'Drag on court', tip: 'In local 2-player, P1 uses W/S and P2 uses ↑/↓.'},
      {action: 'Pause local match', keyboard: 'Esc / P', mouseTouch: 'Pause button', tip: 'Online matches stay live for fairness.'},
    ],
    p1Label: 'Vermilion',
    p2Label: 'Ivory',
    recommendedDrill: 'reaction',
  },
  {
    id: 'checkers',
    title: 'Checkers',
    shortTitle: 'Checkers',
    genre: 'Board',
    difficulty: 'Intermediate',
    duration: '8–15 min',
    players: '2 Players',
    pacing: 'Turn-Based',
    summary:
      'Classic 8×8 draughts on inlaid walnut and maple. Chain multi-jumps, defend your back rank, and crown kings to dominate the diagonals.',
    originNote: 'Traced back to 12th-century Europe, American Checkers uses crisp forced-capture rules for deep tactical play.',
    image: '/src/assets/images/game_checkers_1798523429749.jpg',
    imageAlt: 'Handcrafted inlaid walnut and maple checkers board with charcoal and ivory wooden discs',
    fallbackBg: 'from-stone-800 to-amber-950',
    objective: 'Capture all of your opponent’s discs or trap them with no legal moves remaining.',
    rules: [
      {title: 'Diagonal Steps', detail: 'Men move forward one square diagonally on dark tiles only.'},
      {title: 'Forced Captures', detail: 'If a jump capture is available, you must take it. Multi-jumps must continue if the same piece can jump again.'},
      {title: 'Crowning Kings', detail: 'Reaching the opponent’s far back row promotes a disc into a King that moves and captures both forward and backward.'},
      {title: 'Victory Condition', detail: 'Win when your opponent runs out of pieces or has no legal moves left.'},
    ],
    strategies: [
      'Hold your back row as long as possible to stop your opponent from crowning kings.',
      'Advance in paired formations so every disc has a defender right behind its diagonal.',
      'Use forced captures as bait—offer one disc to immediately reclaim two or three in a multi-jump.',
    ],
    commonMistakes: [
      'Opening the back row too early and letting an opposing piece race straight to promotion.',
      'Advancing a single disc into the center without diagonal support behind it.',
    ],
    controls: [
      {action: 'Select piece & destination', keyboard: 'Arrows / WASD + Enter', mouseTouch: 'Click / Tap piece then target', tip: 'Highlighted rings mark every legal destination.'},
      {action: 'Clear selection', keyboard: 'Esc', mouseTouch: 'Click another piece', tip: 'Forced jumps stay highlighted automatically.'},
    ],
    p1Label: 'Charcoal',
    p2Label: 'Ivory',
    recommendedDrill: 'navigation',
  },
  {
    id: 'gomoku',
    title: 'Gomoku',
    shortTitle: 'Gomoku',
    genre: 'Strategy',
    difficulty: 'Tactical',
    duration: '6–12 min',
    players: '2 Players',
    pacing: 'Turn-Based',
    summary:
      'Five in a row on a calm 13×13 hinoki grid. Every stone stays permanently placed—race to build open-ended threats while shutting down your rival.',
    originNote: 'Known in Japan as Gomokunarabe ("five stones in a row"), it rewards pattern vision over memorization.',
    image: '/src/assets/images/game_gomoku_1798523430050.jpg',
    imageAlt: 'Minimalist pale Japanese hinoki wood Gomoku board with black slate and white shell stones',
    fallbackBg: 'from-amber-200 to-stone-400',
    objective: 'Be the first player to place five stones of your color in an unbroken horizontal, vertical, or diagonal line.',
    rules: [
      {title: 'Grid Intersections', detail: 'Slate (Black) plays first. Players alternate placing one stone on any empty intersection.'},
      {title: 'Permanent Stones', detail: 'Stones are never moved or captured once placed on the board.'},
      {title: 'Five in a Row', detail: 'Connect five or more consecutive stones in any direction to win instantly.'},
      {title: 'Board Draw', detail: 'If all 169 intersections are filled with no line of five, the game is a draw.'},
    ],
    strategies: [
      'Always answer an "open three" (three stones with empty spaces at both ends) before it becomes an unstoppable open four.',
      'Build intersecting lines ("forks") that create two open threes simultaneously.',
      'Play close to the existing action—isolated stones in empty corners rarely matter.',
    ],
    commonMistakes: [
      'Tunnel-visioning on your own three-in-a-row while missing your opponent’s open diagonal.',
      'Blocking a three on only one side and forgetting the opposite end can still extend to four.',
    ],
    controls: [
      {action: 'Move cursor', keyboard: 'Arrows / WASD', mouseTouch: 'Hover intersection', tip: 'A faint ghost stone shows exact placement.'},
      {action: 'Place stone', keyboard: 'Space / Enter', mouseTouch: 'Click / Tap intersection', tip: 'Last placed stone displays a subtle center marker.'},
    ],
    p1Label: 'Slate',
    p2Label: 'Shell',
    recommendedDrill: 'navigation',
  },
  {
    id: 'reversi',
    title: 'Reversi',
    shortTitle: 'Reversi',
    genre: 'Board',
    difficulty: 'Tactical',
    duration: '8–14 min',
    players: '2 Players',
    pacing: 'Turn-Based',
    summary:
      'Outflank and flip your opponent’s discs across a deep felt 8×8 board. Few pieces early on often leads to dominating the final corner rush.',
    originNote: 'Invented in Victorian England in 1883 and renowned for dramatic late-game momentum swings.',
    image: '/src/assets/images/game_reversi_1798523430121.jpg',
    imageAlt: 'Deep forest-green felt and oak Reversi board with obsidian and cream reversible discs',
    fallbackBg: 'from-emerald-950 to-stone-900',
    objective: 'Finish the match with more discs of your color facing up than your opponent.',
    rules: [
      {title: 'Sandwich to Flip', detail: 'Place a disc so at least one line of opponent discs is trapped between your new disc and another of your discs.'},
      {title: 'All Directions Flip', detail: 'Lines flip simultaneously across rows, columns, and both diagonals.'},
      {title: 'Forced Pass', detail: 'If you have zero legal moves, your turn passes automatically back to your opponent.'},
      {title: 'Final Count', detail: 'When neither player can move, the player with the most discs wins.'},
    ],
    strategies: [
      'Corners are priceless—once captured, a corner disc can never be flipped and anchors entire edges.',
      'Avoid the squares diagonally adjacent to an empty corner ("X-squares") unless you can immediately secure the corner.',
      'Keep your own disc count small in the opening so your opponent runs out of safe moves.',
    ],
    commonMistakes: [
      'Grabbing the maximum number of flips on every early turn, which hands the opponent corner access.',
      'Forgetting that a forced pass can give your rival two consecutive moves in the endgame.',
    ],
    controls: [
      {action: 'Move cursor', keyboard: 'Arrows / WASD', mouseTouch: 'Hover valid square', tip: 'Subtle dots highlight every legal placement.'},
      {action: 'Place & flip', keyboard: 'Space / Enter', mouseTouch: 'Click / Tap square', tip: 'Hovering previews how many discs will flip.'},
    ],
    p1Label: 'Obsidian',
    p2Label: 'Ivory',
    recommendedDrill: 'combo',
  },
  {
    id: 'chess',
    title: 'Chess',
    shortTitle: 'Chess',
    genre: 'Strategy',
    difficulty: 'Tactical',
    duration: '10–25 min',
    players: '2 Players',
    pacing: 'Turn-Based',
    summary:
      'Classic 8×8 royal strategy with full legal rules—castling, en passant, pawn promotion, checkmate detection, and three computer difficulty levels.',
    originNote: 'Over 1,500 years of tactical evolution culminating in the modern Staunton standard played worldwide.',
    image: '/src/assets/images/game_chess_1798524222920.jpg',
    imageAlt: 'Handcrafted walnut and maple chess board with matte ebonized charcoal and ivory Staunton pieces',
    fallbackBg: 'from-stone-800 to-amber-950',
    objective: 'Trap the opponent’s king in checkmate—attacked with zero legal escapes.',
    rules: [
      {title: 'White Moves First', detail: 'Each piece moves along its unique path: pawns forward, knights in an L-shape, bishops diagonally, rooks orthogonally, queens both.'},
      {title: 'Special Moves', detail: 'Castling protects your king while activating your rook; pawns can capture en passant and promote on the final rank.'},
      {title: 'Check & Escape', detail: 'You may never leave your own king under attack. When in check, you must block, capture the attacker, or move the king.'},
      {title: 'Checkmate or Draw', detail: 'Zero legal moves while in check is checkmate; zero legal moves when safe is stalemate (draw).'},
    ],
    strategies: [
      'Contest the four center squares early with pawns and knights before launching flank attacks.',
      'Castle early to tuck your king behind pawns and connect your rooks.',
      'Avoid moving the same piece repeatedly in the opening when undeveloped pieces are still resting on the back rank.',
    ],
    commonMistakes: [
      'Bringing the queen out too early where enemy minor pieces can harass it while gaining free development.',
      'Ignoring opponent checks and back-rank weaknesses in the middlegame.',
    ],
    controls: [
      {action: 'Select piece & move', keyboard: 'Arrows / WASD + Enter', mouseTouch: 'Click / Tap piece then square', tip: 'Dots mark quiet legal moves; rings mark captures.'},
      {action: 'Cancel selection', keyboard: 'Esc', mouseTouch: 'Click another piece', tip: 'Promotion opens a piece chooser automatically.'},
    ],
    p1Label: 'White',
    p2Label: 'Black',
    recommendedDrill: 'navigation',
  },
  {
    id: 'carrom',
    title: 'Carrom',
    shortTitle: 'Carrom',
    genre: 'Arcade',
    difficulty: 'Intermediate',
    duration: '6–12 min',
    players: '2 Players',
    pacing: 'Turn-Based',
    summary:
      'Flick your ivory striker across a polished birch board to pocket all nine of your coins and cover the red Queen before your rival clears theirs.',
    originNote: 'Beloved across South Asia and tabletop clubs worldwide for its silky angle geometry and rebound play.',
    image: '/src/assets/images/game_carrom_1798524223662.jpg',
    imageAlt: 'Overhead view of a pale birch plywood Carrom board with rosewood frame and black white and red wooden coins',
    fallbackBg: 'from-amber-800 to-stone-900',
    objective: 'Pocket all nine of your coins (White or Black) first. Cover the red Queen with a follow-up coin to claim it.',
    rules: [
      {title: 'Baseline Slide', detail: 'Slide your striker left or right along your baseline before choosing your aim angle and shot power.'},
      {title: 'Keep Your Turn', detail: 'Potting one of your own coins rewards another consecutive shot.'},
      {title: 'Cover the Queen', detail: 'After potting the vermilion Queen, sink one of your own coins on the very next turn to claim it—otherwise it returns to center.'},
      {title: 'Striker Foul', detail: 'Sinking the striker ends your turn immediately and resets it to the next baseline.'},
    ],
    strategies: [
      'Line up the striker directly behind your coin toward the target corner pocket for clean straight-in cuts.',
      'Use gentle medium power when coins sit near pockets so they drop smoothly instead of bouncing out.',
      'Only target the Queen once you already have an easy follow-up coin waiting near a pocket to cover it.',
    ],
    commonMistakes: [
      'Blasting every shot at maximum power, which scatters coins unpredictably and risks fouling the striker.',
      'Potting the Queen with no follow-up shot lined up.',
    ],
    controls: [
      {action: 'Position striker', keyboard: 'Baseline slider', mouseTouch: 'Drag Position slider', tip: 'Slide anywhere between the two corner circles.'},
      {action: 'Aim & power', keyboard: 'Power slider', mouseTouch: 'Aim on board & release', tip: 'Click or tap Strike button to fire cleanly.'},
    ],
    p1Label: 'White',
    p2Label: 'Black',
    recommendedDrill: 'reaction',
  },
  {
    id: 'pool8',
    title: '8 Ball Pool',
    shortTitle: '8 Ball',
    genre: 'Arcade',
    difficulty: 'Intermediate',
    duration: '6–12 min',
    players: '2 Players',
    pacing: 'Turn-Based',
    summary:
      'Break the full fifteen-ball rack on deep slate-blue felt. Claim solids or stripes, clear your group cleanly, and sink the black 8-ball to win.',
    originNote: 'The world’s most popular cue sport, built on crisp ghost-ball angles and cue-ball positioning.',
    image: '/src/assets/images/game_eight_ball_pool_1798524223814.jpg',
    imageAlt: 'Slate-blue wool felt 8 ball pool table with oak rails, triangle rack of solid and striped balls, and maple cue',
    fallbackBg: 'from-slate-800 to-sky-950',
    objective: 'Clear all seven balls in your assigned group (solids 1–7 or stripes 9–15), then legally pocket the 8-ball.',
    rules: [
      {title: 'Open Table Break', detail: 'The table stays open until a player legally pockets a solid or striped ball without scratching.'},
      {title: 'Group Assignment', detail: 'Your first clean pot locks in solids or stripes for the remainder of the rack.'},
      {title: 'Keep Shooting', detail: 'Pocket any ball from your own group without scratching the cue ball to stay at the table.'},
      {title: 'The 8-Ball Decider', detail: 'Sinking the 8-ball after clearing your group wins. Potting it early or scratching on the 8-ball forfeits the match.'},
    ],
    strategies: [
      'Aim through the center of the target ball toward the far lip of the pocket rather than rushing high power.',
      'Clear clustered balls early while you still have easy backup shots available.',
      'Check where the cue ball rolls after impact so you leave an angle on your next ball.',
    ],
    commonMistakes: [
      'Hitting the break or simple cut shots at 100% power and scratching the cue ball.',
      'Accidentally bumping the 8-ball toward a corner while clearing your last couple of balls.',
    ],
    controls: [
      {action: 'Aim cue stick', keyboard: 'Point on table', mouseTouch: 'Move pointer / drag', tip: 'White dashed guide previews the cue path.'},
      {action: 'Adjust power & shoot', keyboard: 'Power slider', mouseTouch: 'Click table or press Shoot', tip: 'Lower power improves precision on short cuts.'},
    ],
    p1Label: 'Player 1',
    p2Label: 'Player 2',
    recommendedDrill: 'reaction',
  },
  {
    id: 'billiards',
    title: 'English Billiards',
    shortTitle: 'Billiards',
    genre: 'Arcade',
    difficulty: 'Tactical',
    duration: '8–15 min',
    players: '2 Players',
    pacing: 'Turn-Based',
    summary:
      'Classic three-ball billiards on deep emerald baize. Score cannons, red pots, opponent pots, and delicate in-offs to reach 31 points first.',
    originNote: 'The historic ancestor of snooker, celebrating creative caroms and continuous scoring breaks.',
    image: '/src/assets/images/game_billiards_1798524224975.jpg',
    imageAlt: 'Classic emerald-green baize English billiards table with walnut rails and red white and yellow balls',
    fallbackBg: 'from-emerald-950 to-stone-900',
    objective: 'Score points via cannons, potting balls, or in-offs to be the first player to reach 31 points.',
    rules: [
      {title: 'Three Balls Only', detail: 'Player 1 cues with White, Player 2 cues with Yellow, and both players share the Red object ball.'},
      {title: 'Cannon (+2 pts)', detail: 'Strike both the Red ball and your opponent’s cue ball in a single shot to score a cannon.'},
      {title: 'Pots & In-Offs', detail: 'Potting Red or going in-off Red scores +3 points; potting or going in-off your opponent’s ball scores +2 points.'},
      {title: 'Keep Scoring', detail: 'Every scoring shot earns another turn. Pocketed balls automatically respot so play never stalls.'},
    ],
    strategies: [
      'Target the Red ball whenever possible—every red pot or red in-off yields 3 points instead of 2.',
      'Use gentle soft-speed cannons when the two object balls sit near the middle of the table.',
      'Play off the object ball with slight pace so your own cue ball stays in open view for a follow-up shot.',
    ],
    commonMistakes: [
      'Treating it like 8 Ball Pool and ignoring high-value 3-point red in-offs.',
      'Blasting the balls hard and separating them to opposite ends of the table.',
    ],
    controls: [
      {action: 'Aim cue stick', keyboard: 'Point on table', mouseTouch: 'Move pointer / drag', tip: 'White cues Player 1; Yellow cues Player 2.'},
      {action: 'Adjust power & shoot', keyboard: 'Power slider', mouseTouch: 'Click table or press Shoot', tip: 'First to 31 points wins the frame.'},
    ],
    p1Label: 'White',
    p2Label: 'Yellow',
    recommendedDrill: 'reaction',
  },
  {
    id: 'pacman',
    title: 'Pac-Man',
    shortTitle: 'Pac-Man',
    genre: 'Arcade',
    difficulty: 'Beginner',
    duration: '3–8 min',
    players: '1–2 Players',
    pacing: 'Real-Time',
    summary:
      'Navigate a glowing cobalt maze, eat every ivory pellet, wrap through side tunnels, and flip the chase with golden power orbs to score big.',
    originNote: 'The 1980 arcade icon that proved sharp corridor planning and rhythm beat pure button mashing.',
    image: '/src/assets/images/game_arcade_pacman_1798528327342.jpg',
    imageAlt: 'Dark indigo slate retro arcade maze board with glowing blue walls, golden orbs, yellow chomper, and colorful ghosts',
    fallbackBg: 'from-slate-900 to-indigo-950',
    objective: 'Clear every pellet and power orb in the maze while avoiding ghosts—or race a friend online for the highest score.',
    rules: [
      {title: 'Clear the Maze', detail: 'Every small pellet scores +10 points and clearing the board launches the next faster level with a +250 bonus.'},
      {title: 'Power Orbs', detail: 'The four pulsing corner orbs award +50 points and temporarily turn ghosts blue so you can catch them for +200 points.'},
      {title: 'Wrap-Around Tunnel', detail: 'Use the open center-row tunnel on the left and right edges to slip around chasing ghosts.'},
      {title: 'Three Lives', detail: 'Running into an active ghost costs one life; in online score races, both players compare final totals.'},
    ],
    strategies: [
      'Queue your turn slightly before reaching a corner—input buffering snaps you cleanly into side corridors.',
      'Save corner power orbs until ghosts cluster near you so you can capture several in a single run.',
      'Clear outer quadrants early while leaving easy escape loops through the middle tunnel.',
    ],
    commonMistakes: [
      'Eating all four power orbs at the very start of the round before ghosts have even left the center.',
      'Getting trapped in the bottom corners when two ghosts close in from opposite exits.',
    ],
    controls: [
      {action: 'Move & queue turn', keyboard: 'Arrow Keys or WASD', mouseTouch: 'On-screen D-pad', tip: 'Press your next direction early for smooth cornering.'},
      {action: 'Pause solo game', keyboard: 'Pause button', mouseTouch: 'Pause button', tip: 'Online races run continuously until finished.'},
    ],
    p1Label: 'Player 1',
    p2Label: 'Player 2',
    recommendedDrill: 'navigation',
  },
  {
    id: 'mario',
    title: 'Super Mario Bros',
    shortTitle: 'Mario',
    genre: 'Arcade',
    difficulty: 'Beginner',
    duration: '3–6 min',
    players: '1–2 Players',
    pacing: 'Real-Time',
    summary:
      'Run, leap warp pipes, bump golden question blocks, collect coins, stomp patrol foes, and race to the flagpole castle.',
    originNote: 'Inspired by the classic side-scrolling platformer that set the standard for crisp jump arcs and level flow.',
    image: '/src/assets/images/game_arcade_mario_1798528327621.jpg',
    imageAlt: 'Handcrafted miniature platformer diorama with terracotta bricks, golden blocks, emerald pipes, and clouds against a blue sky',
    fallbackBg: 'from-sky-600 to-emerald-800',
    objective: 'Reach the flagpole castle with the highest score from coins, question blocks, stomps, and remaining lives.',
    rules: [
      {title: 'Bump Question Blocks', detail: 'Jump underneath golden ? blocks to pop bonus coins (+100 points each).'},
      {title: 'Stomp Patrol Foes', detail: 'Land on top of patrolling foes to defeat them (+200 points) and bounce slightly higher.'},
      {title: 'Mind the Gaps', detail: 'Use Shift sprint momentum to clear wider canyon gaps and tall emerald pipes cleanly.'},
      {title: 'Flagpole Finish', detail: 'Tagging the flagpole clears the course with a +1000 bonus plus +250 per remaining life.'},
    ],
    strategies: [
      'Hold Shift to carry extra horizontal speed across gaps and chain jumps smoothly.',
      'Time your jumps onto patrol foes from slightly ahead so you land cleanly on top rather than hitting their sides.',
      'Explore upper brick lanes to grab extra clusters of golden coins.',
    ],
    commonMistakes: [
      'Stopping right at the edge of wide gaps instead of taking a short running start.',
      'Running directly into the sides of patrol foes while sprinting without jumping.',
    ],
    controls: [
      {action: 'Run left / right', keyboard: 'A / D or ← / →', mouseTouch: 'On-screen arrows', tip: 'Hold Shift to sprint faster.'},
      {action: 'Jump', keyboard: 'Space / W / ↑', mouseTouch: 'Jump button', tip: 'Includes coyote-time grace off platform edges.'},
    ],
    p1Label: 'Player 1',
    p2Label: 'Player 2',
    recommendedDrill: 'navigation',
  },
  {
    id: 'sonic',
    title: 'Sonic',
    shortTitle: 'Sonic',
    genre: 'Arcade',
    difficulty: 'Intermediate',
    duration: '2–5 min',
    players: '1–2 Players',
    pacing: 'Real-Time',
    summary:
      'Race across rolling Green Hill slopes, gather spinning golden rings, launch off spring pads, spin-dash through bots, and pass the goal signpost.',
    originNote: 'Celebrates fluid momentum, risk-reward speed bursts, and ring-shield survivability.',
    image: '/src/assets/images/game_arcade_sonic_1798528327950.jpg',
    imageAlt: 'Curved cobalt-blue and checkerboard green-hill speed ramp model with brass golden rings in sunlit studio',
    fallbackBg: 'from-blue-700 to-emerald-700',
    objective: 'Sprint to the Goal Signpost as fast as possible while holding golden rings for massive bonus points.',
    rules: [
      {title: 'Golden Ring Shield', detail: 'Rings award +25 points each and protect you from hits—if struck while carrying rings, they scatter instead of costing a life.'},
      {title: 'Spin-Dash Boost', detail: 'Press Shift, S, or ↓ while running to curl into a cobalt spin ball that bursts forward and smashes patrol bots.'},
      {title: 'Springs & Boost Pads', detail: 'Red spring pads catapult you over canyons; amber boost arrows launch you into instant top speed.'},
      {title: 'Speed & Ring Bonus', detail: 'Finish at the Goal Signpost to earn +1000 plus extra bonuses for remaining rings and fast clear time.'},
    ],
    strategies: [
      'Hold at least one ring at all times—even a single ring turns a lethal hit into a harmless scatter.',
      'Trigger Spin-Dash right before downhill slopes and bot clusters to carve straight through them.',
      'Hit springs squarely to ride the upper ring arcs over every canyon.',
    ],
    commonMistakes: [
      'Braking before every hill instead of trusting momentum and spring pads.',
      'Ignoring scattered rings when hit while down to zero spares.',
    ],
    controls: [
      {action: 'Run left / right', keyboard: 'A / D or ← / →', mouseTouch: 'On-screen arrows', tip: 'Speed builds smoothly with momentum.'},
      {action: 'Jump / Spin-Dash', keyboard: 'Space / W / ↑ · Shift / S / ↓', mouseTouch: 'Jump & Dash buttons', tip: 'Spinning balls defeat bots on contact.'},
    ],
    p1Label: 'Player 1',
    p2Label: 'Player 2',
    recommendedDrill: 'combo',
  },
];

export function getGameGuide(id: GameId): GameGuide {
  return GAME_CATALOG.find((g) => g.id === id) ?? GAME_CATALOG[0];
}
