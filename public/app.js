// The socket connects only after the guest identity is ready (see "Guest identity" section below).
// The auth callback runs on every (re)connect, so a refreshed token is picked up automatically.
const socket = io(window.RiftServer.origin || undefined, { autoConnect: false, auth: (cb) => cb({ token: getPlayerToken() }) });

// ==========================================================================
// Internationalization (i18n) - English, Turkish, Korean
// ==========================================================================
const TRANSLATIONS = {
  en: {
    // Start Screen / Main Menu
    lobbyBadge: "LOL GRID STRATEGY",
    lobbyTitle: "RIFT POSSESSION",
    lobbySubtitle: "Claim hex criteria with League of Legends champions",
    howToPlayBtn: "HOW TO PLAY & RULES",
    modeSameScreenTitle: "Same Screen",
    modeSameScreenDesc: "2 Players take turns on this single device",
    modeOnlineSummonersTitle: "Online Summoners",
    modeOnlineSummonersDesc: "Matchmake with an online opponent with matching options",
    modeOnlineFriendTitle: "Online With a Friend",
    modeOnlineFriendDesc: "Create or enter a custom Room Code to duel",
    modeSoloTitle: "Solo-Bolo",
    modeSoloDesc: "Single player high score challenge. Re-claim hexes for combo points!",
    modeDailySoloTitle: "Daily Solo Challenge",
    modeDailySoloDesc: "Identical daily hex board worldwide! Compete for the top leaderboard.",

    // Options Screen
    badgeLocalPlay: "LOCAL PLAY",
    badgeMatchmaking: "MATCHMAKING",
    badgePrivateDuel: "PRIVATE DUEL",
    badgeSoloChallenge: "SOLO CHALLENGE",
    badgeDailyChallenge: "DAILY CHALLENGE",
    modeOnlineSummonersSub: "Find an opponent online with these exact game options",
    modeOnlineFriendSub: "Enter the same room code and options to duel a friend",
    modeSoloSub: "Capture all 37 hexes. Hex re-captures yield combo points!",
    modeDailySoloSub: "Today's worldwide grid! Complete all 37 hexes to register on the leaderboard.",
    btnStartSameScreen: "START SAME SCREEN MATCH",
    btnFindOpponent: "FIND OPPONENT",
    btnJoinCreateRoom: "JOIN / CREATE ROOM",
    btnStartSoloBolo: "START SOLO-BOLO",
    btnStartDailySolo: "START DAILY CHALLENGE",
    btnCreateFriendLobby: "CREATE & WAIT FOR FRIEND",
    btnJoinFriendGame: "JOIN MATCH",
    roomCodeLabel: "Room Code",
    roomCodePlaceholder: "ENTER ROOM CODE (e.g. K7M2QX)",
    roomCodeHint: "Enter the code shared by your friend to join their match or spectate.",
    nicknameLabel: "Summoner Nickname",
    nicknamePlaceholder: "ENTER NICKNAME (e.g. Faker)",
    nicknameHint: "Your name will be immortalized on the daily leaderboard upon clearing the Rift!",
    dailyLeaderboardBadge: "DAILY RANKINGS",
    dailyLeaderboardTitle: "TODAY'S RIFT LEGENDS",
    colRank: "#",
    colSummoner: "SUMMONER",
    colScore: "SCORE",
    colTime: "TIME",
    leaderboardEmpty: "No scores recorded yet today. Be the first to conquer the Rift!",
    leaderboardResetNote: "Resets daily at 00:00 UTC with an identical grid worldwide.",
    endgameBtnLeaderboard: "Daily Leaderboard",
    endgameLeaderboardSub: "View today's top worldwide solo rankings",
    spectatorStatus: "SPECTATING MATCH (VIEW-ONLY)",
    tabCreateRoom: "CREATE ROOM",
    tabJoinRoom: "JOIN WITH CODE",
    generatedRoomCodeLabel: "Your Room Code",
    createRoomHint: "A unique room code is generated when you create the lobby. Create it, then invite your friend!",
    waitingBadge: "MATCH LOBBY",
    waitingTitle: "SUMMONING RIVAL",
    waitingSubtitle: "Share your room code or direct link with a friend to begin",
    waitingRoomCodeLabel: "ROOM CODE",
    btnCopyCode: "Copy Code",
    btnShareInviteLink: "SHARE INVITE LINK",
    waitingPlayerStatus: "Waiting for Player 2 to join... (1/2)",
    waitingCancelBtn: "← LEAVE LOBBY",
    inviteLinkCopiedToast: "Invite link copied to clipboard!",
    codeCopiedToast: "Room code copied to clipboard!",
    roomCodePending: "Generated when you create the room",
    roomCodeInvalid: "Enter a valid 6-character room code.",
    friendCreatingRoom: "Creating your room...",
    friendJoiningRoom: "Connecting to room {code}...",
    friendInvitedToRoom: "Invited to Room: {code}. Click JOIN MATCH to start!",
    err_ROOM_NOT_FOUND: "Room not found! Check the room code and try again.",
    err_SETTINGS_LOCKED: "Settings can't be changed after the game has started!",
    err_DAILY_NO_REMATCH: "The Daily Challenge can only be played once. No rematch!",
    err_INVALID_REQUEST: "Invalid request!",
    err_SERVER_BUSY: "The server is busy right now. Please try again in a moment.",
    connectionLost: "Connection lost. Please refresh the page to continue.",
    tooManyConnections: "Too many connections from your network. Please try again later.",
    err_AUTH_REQUIRED: "Your session could not be verified. Reconnecting...",
    err_GAME_OVER: "The game is already over.",
    err_SESSION_REPLACED: "This game was opened in another tab. Reload this page to play here instead.",
    btnReloadPage: "RELOAD",
    timerPaused: "Paused",
    sessionResumed: "Reconnected. Your game was restored.",
    joinRulesHostHint: "The host sets the match rules. You will see them once you join the room.",
    rulesSummary: "Rules: Chaining {chain} · Locking {lock} · Timer {timer}",
    rulesOn: "ON",
    rulesOff: "OFF",
    rulesTimerUnlimited: "Unlimited",
    rulesSecondsSuffix: "s",
    opponentDisconnectedCountdown: "Opponent lost connection. If they do not return within {seconds}s, you win.",
    opponentReconnected: "Opponent is back.",
    opponentLeftMsg: "Opponent disconnected.",
    opponentLeftBanner: "Opponent has left or disconnected from the match.",
    endgameForfeitWin: "FORFEIT VICTORY",
    endgameForfeitWinSub: "Opponent did not return in time - victory by forfeit.",
    endgameForfeitLoss: "FORFEIT DEFEAT",
    endgameForfeitLossSub: "You did not return in time - defeat by forfeit.",
    endgameForfeitLeftWinSub: "Opponent left the game - victory by forfeit.",
    endgameForfeitLeftLossSub: "You left the game - defeat by forfeit.",
    leaveForfeitConfirm: "Leaving a running online match counts as a forfeit and you will lose. Leave anyway?",
    err_DAILY_ALREADY_PLAYED: "You have already played today's Daily Challenge. Come back tomorrow!",
    serverWaking: "Waking up the server… this can take up to a minute",
    playerRateLimited: "Too many new players from your network right now. You can keep playing, but your score will not be saved.",
    nicknameInvalid: "Invalid nickname. Use 1-16 characters without special control characters.",
    dailyPlayedSummary: "Played today: {score} pts, rank #{rank}",
    dailyPlayedSummaryNoRank: "Played today: {score} pts",
    dailyRunInProgress: "Your run for today has already started.",
    endgameDailyRank: "Your rank today: #{rank}",
    matchRulesHeading: "Match Rules",
    hexChainingTitle: "Hex Chaining",
    hexChainingDesc: "Continuous path propagation across matches",
    champLockingTitle: "Champion Locking",
    champLockingDesc: "Locked champions cannot be reused",
    turnTimerTitle: "Turn Timer",
    turnTimerDesc: "Time allowed per turn",
    timer30s: "30 Seconds",
    timer60s: "1 Minute",
    timerUnlimited: "Unlimited",
    timer2m30s: "2m 30s (Fixed)",
    dailySoloRulesFixed: "Chaining: ON | Locking: ON | Match Time: 2m 30s (Standardized Worldwide)",
    dailyPlayedAlready: "You have already completed today's Daily Solo Challenge! Check the leaderboard or return tomorrow.",
    dailyOnceWarning: "Notice: Daily Challenge can only be attempted once per day per player.",
    backBtn: "← BACK",
    startGameBtn: "START GAME",

    // How to Play Modal
    guideBadge: "SUMMONER'S MANUAL",
    guideTitle: "HOW TO PLAY RIFT POSSESSION",
    guideSubtitle: "Master the 37-hex grid with strategic champion knowledge",
    guideStep1Title: "Objective & The Hex Grid",
    guideStep1Text: "The board consists of 37 hexagonal tiles arranged in a radius-3 grid. Each hex has a specific category criterion (Region, Role, Skin Set, Mechanic, Species, Release Year, Resource, Range, or Gender). Your goal is to capture more tiles than your rival!",
    guideStep2Title: "How a Turn Works",
    guideRule1Title: "Select a Hex:",
    guideRule1Desc: "Click an eligible tile on the grid.",
    guideRule2Title: "Name a Valid Champion:",
    guideRule2Desc: "Type any League champion that satisfies that tile's requirement (e.g., Ionia, True Damage, Spirit Blossom, Yordle) and hit Enter or submit.",
    guideRule3Title: "Hex Claimed:",
    guideRule3Desc: "The tile is painted in your team's color with the champion's portrait!",
    guideStep3Title: "Special Match Rules (Toggles)",
    guideRuleChainingBadge: "HEX CHAINING",
    guideRuleChainingDesc: "When ON, after your opening turn you must claim a hex that is adjacent (touching) to your existing claimed territory. When OFF, you can pick any tile on the entire board.",
    guideRuleLockingBadge: "CHAMPION LOCKING",
    guideRuleLockingDesc: "When ON, once a champion is successfully used anywhere, it is locked and cannot be used again by either player for the rest of the game.",
    guideStep4Title: "Game Modes",
    guideModeSameScreenTitle: "Same Screen:",
    guideModeSameScreenDesc: "Pass-and-play duel on 1 device.",
    guideModeOnlineSummonersTitle: "Online Summoners:",
    guideModeOnlineSummonersDesc: "Automatic matchmaking with real players online.",
    guideModeOnlineFriendTitle: "Online With a Friend:",
    guideModeOnlineFriendDesc: "Enter a custom Room Code to duel a buddy.",
    guideModeSoloTitle: "Solo-Bolo:",
    guideModeSoloDesc: "Re-claim tiles to stack escalating combo points and set the ultimate high score!",
    dontShowAgain: "Don't show automatically next time",
    enterTheRiftBtn: "ENTER THE RIFT",

    // In-Game Menu Modal
    menuBadge: "GAME MENU",
    menuTitle: "MATCH PAUSED",
    menuSubtitle: "Choose an action",
    menuResumeMain: "Return to the Game",
    menuResumeSub: "Resume current match and continue playing",
    menuRestartMain: "Restart",
    menuRestartSub: "Restart match with a new board and current rules",
    menuExitMain: "Return to the Menu",
    menuExitSub: "Leave this arena and return to mode selection",

    // Statistics Modal
    statsBadge: "POST-MATCH REPORT",
    statsTitle: "MATCH STATISTICS",
    statsSubtitle: "Comparative performance & tactical analytics",
    statsSectionChamps: "CHAMPIONS DRAFTED & PLAYED",
    statsSectionHighlights: "TACTICAL HIGHLIGHTS",
    closeReturnBtn: "CLOSE & RETURN",
    statsSoloSummaryHeader: "👑 SOLO-BOLO PERFORMANCE SUMMARY",
    statFinalScore: "Final Score",
    statBoardProgress: "Board Progress",
    statClaimedFull: "Hexes Claimed (100%)",
    statTotalTimeElapsed: "Total Time Elapsed",
    statTotalTimeUsed: "Total Time Used",
    statUniqueChamps: "Unique Champions Played",
    statLargestCombo: "Largest Multi-Hex Combo",
    statAvgPointsMove: "Average Points Per Move",
    statHexesOccupied: "Hexes Occupied",
    statChampsDrafted: "Champions Drafted",
    statTerritoryRetaken: "Territory Retaken",
    statLargestChain: "Largest Combo / Chain",
    statTimeoutsIncurred: "Timeouts Incurred",
    statSummonerRoster: "Summoner Champion Roster",
    statChampsUsed: "Champions Used",
    statPool: "Pool",
    statPlayer1Blue: "PLAYER 1 (BLUE)",
    statPlayer2Red: "PLAYER 2 (RED)",
    statBlueSide: "🔵 BLUE SIDE",
    statRedSide: "🔴 RED SIDE",
    statHexWord: "hex(es)",
    statHexInOneTurn: "hexes in one turn",
    statPtsWord: "pts",
    hlRiftConquerorTitle: "Rift Conqueror",
    hlRiftConquerorDesc: "Captured all 37 hexes to amass a colossal {pts} points!",
    hlComboMasterTitle: "Combo Master",
    hlComboMasterDesc: "Chained {chain} hexes in a single decisive play!",
    hlPacePrecisionTitle: "Pace & Precision",
    hlPacePrecisionDesc: "Completed the entire challenge in {time}.",
    hlLolKnowledgeTitle: "LoL Knowledge Depth",
    hlLolKnowledgeDesc: "Leveraged {count} distinct champion criteria matches.",
    hlSpeedDemonTitle: "Speed Demon: {side}",
    hlSpeedDemonDesc: "Completed turns faster with {time1} total thinking time vs {time2}.",
    hlHexReclaimerTitle: "Hex Reclaimer: {side}",
    hlHexReclaimerDesc: "Stole back {retaken} occupied territory from opponent!",
    hlEvenTurfWarTitle: "Even Turf War",
    hlEvenTurfWarDesc: "Both sides stole {retaken} hexes each in fierce counterplay!",
    hlChainMaestroTitle: "Chain Maestro: {side}",
    hlChainMaestroDesc: "Executed a massive {chain}-hex strike in a single move!",
    hlEqualPrecisionTitle: "Equal Precision",
    hlEqualPrecisionDesc: "Both players matched peak moves of {chain} hexes!",
    hlRosterScholarTitle: "Roster Scholar: {side}",
    hlRosterScholarDesc: "Deployed a broader roster of {count} distinct champions.",
    hlClockDisciplineTitle: "Flawless Clock Control",
    hlClockDisciplineDesc: "Zero timeouts occurred from either summoner across the match!",
    hlDisciplinedSummonerTitle: "Disciplined Summoner: {side}",
    hlDisciplinedSummonerDesc: "Maintained clock discipline and suffered fewer timeouts.",

    // Post-Match / Endgame Modal & Best Champions Modal
    headerBtnMatchOptions: "MATCH OPTIONS",
    endgameVictory: "VICTORY",
    endgameDefeat: "DEFEAT",
    endgameDraw: "DRAW",
    endgameBlueSideWins: "BLUE SIDE WINS",
    endgameRedSideWins: "RED SIDE WINS",
    endgameChallengeCompleted: "CHALLENGE COMPLETED",
    endgameMatchCompleted: "MATCH COMPLETED",
    endgameDuelFinished: "DUEL FINISHED",
    endgameRiftCleared: "RIFT CLEARED!",
    endgameChooseNextStep: "Choose your next step",
    endgameSoloSubtitle: "Solo-Bolo challenge finished. Inspect your score & analytics.",
    endgameSameScreenSubtitle: "Same-Screen match concluded.",
    endgameHexesLabel: "HEXES",
    endgameTotalSoloPoints: "TOTAL SOLO POINTS",
    endgameHexesClaimed: "HEXES CLAIMED",
    endgameBtnRematch: "Rematch",
    endgameRematchSub: "Play again with current rules (Both players must accept)",
    endgameRematchSubSolo: "Start a fresh Solo-Bolo run on a new board",
    endgameRematchSubSameScreen: "Play another match with these settings",
    endgameRematchRequestedWait: "Rematch requested! Waiting for opponent...",
    endgameRematchYouVoted: "You voted for a rematch. Waiting for opponent... ({votes}/{needed})",
    endgameRematchOpponentWants: "Opponent wants a rematch! Click \"Rematch\" to start! ({votes}/{needed})",
    endgameBtnBestChamps: "Best Champions",
    endgameBestChampsSub: "Ranked optimal champions for this exact board & rules",
    endgameBestChampsSubRules: "Ranked optimal champions for this exact board (Hex Chaining: {chaining})",
    endgameBtnStatistics: "Statistics",
    endgameStatisticsSub: "Hex control, champion pool, retakes, and tactical data",
    endgameBtnReview: "Review",
    endgameReviewSub: "Inspect the map, tiles, and captured territory freely",
    endgameBtnShare: "Share Results",
    endgameShareSub: "Copy your match results & board score to share",
    endgameShareCopied: "Results copied to clipboard!",
    sharedResultModalBadge: "MATCH OUTCOME",
    sharedResultModalTitle: "RIFT POSSESSION",
    sharedResultSoloTitle: "SOLO-BOLO CHALLENGE",
    sharedResultDailyTitle: "DAILY SOLO CHALLENGE",
    sharedResultDuelTitle: "RIFT DUEL",
    sharedResultScoreLabel: "Score: {score} Points",
    sharedResultCleared: "37/37 Hexes Cleared",
    sharedResultWinnerBlue: "BLUE SIDE VICTORY",
    sharedResultWinnerRed: "RED SIDE VICTORY",
    sharedResultDraw: "STALEMATE DRAW",
    sharedResultPlayNow: "PLAY RIFT POSSESSION",
    endgameBtnMenu: "Back to the Menu",
    endgameMenuSub: "Exit session and return to game modes",
    footerFollowHeading: "FOLLOW US FOR MORE GAMES",
    footerPrivacy: "Privacy",
    footerContact: "Contact",
    footerTerms: "Terms",
    // Riot Games' mandatory legal wording is intentionally kept in English in every language
    footerRiotDisclaimer: "Rift Possession was created under Riot Games' \"Legal Jibber Jabber\" policy using assets owned by Riot Games. Riot Games does not endorse or sponsor this project. Rift Possession isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.",
    footerLegal: "All logos and brands are property of their respective owners and are used for identification purposes only",

    // Best Champions Modal
    bestChampsBadge: "TACTICAL INTEL",
    bestChampsTitle: "OPTIMAL CHAMPIONS",
    bestChampsRulesNote: "Ranked for this match's board layout with Hex Chaining {chaining}.",
    bestChampsChainingOn: "ENABLED (Continuous Propagation)",
    bestChampsChainingOff: "DISABLED (Adjacent Neighbors Only)",
    bestChampsSearchPlaceholder: "Search champion name...",
    bestChampsShowingCount: "Showing {count} of {total} champions",
    bestChampsNoMatches: "No matching champions found.",
    bestChampsMaxSingleMove: "Max Single Move",
    bestChampsHexSingle: "Hex",
    bestChampsHexPlural: "Hexes",
    bestChampsBestPlacement: "Best placement: {crit} | Total tiles matched: {count}",
    bestChampsMatchesBoard: "Matches {count} tile(s) on board",

    // Category Type Names
    cat_REGION: "Region",
    cat_ROLE: "Role",
    cat_SKIN: "Skin Set",
    cat_SPECIES: "Species",
    cat_MECH: "Mechanic",
    cat_RESOURCE: "Resource",
    cat_RANGE: "Range",
    cat_GENDER: "Gender",
    cat_YEAR: "Release Year",

    // Category Tags & UI
    skinTag: "Skins",
    selectedPrefix: "Selected: ",
    selectedNone: "None",

    // Static page chrome, in-game HUD, status line, server-message mappings, share texts
    selectLanguage: "Select language",
    legalNavLabel: "Legal",
    docTitle: "Rift Possession - LoL Grid Strategy",
    docDescription: "Web-based League of Legends strategic hex territory game. Choose champions matching region, role, skins, and mechanics.",
    roomWord: "ROOM",
    turnWaitingMatch: "Waiting for match...",
    sysWaitingOpponent: "Waiting for opponent to connect...",
    opponentWantsRestartBadge: "Opponent wants to restart",
    headerBtnMenu: "MENU",
    liveMatch: "LIVE MATCH",
    p1Title: "BLUE SIDE",
    p2Title: "RED SIDE",
    soloBoardProgress: "BOARD PROGRESS",
    soloPointsTitle: "SOLO POINTS",
    ptsLabel: "PTS",
    ptsValue: "{pts} PTS",
    champInputPlaceholder: "Type Champion name to claim hex...",
    claimBtn: "CLAIM",
    reopenEndgameTitle: "Reopen match end options",
    closeBtn: "CLOSE",
    lbToday: "TODAY",
    lbModalDate: "{date} • TOP WORLDWIDE PLAYERS",
    lbLoading: "Loading scores...",
    lbSummonerFallback: "Summoner",
    lbScorePts: "{score} pts",
    hostControlsTitle: "Controlled by Player 1 (Host)",
    menuRestartSubLocal: "Restart match immediately with a fresh board",
    menuRestartSubVote: "Vote to restart match with current opponent",
    sysRestartingLocal: "Restarting match with fresh board...",
    sysRestartVoted: "You voted to restart the match. Waiting for opponent...",
    matchmakingSearching: "Searching for an opponent with matching rules...",
    matchmakingCancelledMsg: "Matchmaking cancelled.",
    matchFoundMsg: "Opponent matched! Connecting to arena...",
    sysDailyActive: "Daily Solo Challenge active! Capture all 37 hexes to register your score on the leaderboard.",
    sysSoloActive: "Solo-Bolo active! Re-claim hexes with different champions for combo points.",
    sysSameScreenActive: "Same-Screen active! Blue Side and Red Side share this device.",
    sysConnectedHost: "Connected as Blue Side (Host). Waiting for opponent...",
    sysConnectedGuest: "Connected as Red Side (Guest). Waiting for opponent...",
    sysDailyStart: "Daily Challenge active! Capture all 37 hexes! (Timer: {timer})",
    sysSoloStart: "Solo-Bolo: Capture all 37 hexes! Hex re-claims yield combo points. (Timer: {timer})",
    sysMatchNotStarted: "Match has not started yet.",
    sysSpectatingViewOnly: "You are spectating this match (View-Only).",
    sysNotYourTurn: "It is not your turn!",
    sysHexClaimed: "This hex is already claimed!",
    sysMoveOk: "Great! {champ} claimed {count} hex(es) (+{pts} pts)!",
    comboGain: "+{pts} PTS ({count} HEX)",
    comboPenalty: "-{pts} PTS (Mistake #{n})",
    sysPenalty: "{reason} (Penalty: -{pts} pts)",
    rejInvalidChampionSolo: "Invalid champion! Try again.",
    rejInvalidChampionVersus: "Invalid champion! Turn passes.",
    rejAlreadyPlayed: "This champion was already played on this hex! Use another champion.",
    rejLockedSolo: "Champion was already locked! Try another.",
    rejLockedVersus: "Champion was already locked! Turn passes.",
    rejMismatchSolo: "Criteria mismatch! Try again.",
    rejMismatchVersus: "Criteria mismatch! Turn passes.",
    srvTargetNotFound: "Target hex not found!",
    srvTargetNotNeutral: "Target must be an unclaimed, neutral hex!",
    rejAlreadyPlayedNamed: "{champ} was already played on this hex! Use another champion.",
    turnClaimed: "{champ} claimed {count} hexes!",
    turnClaimedOne: "{champ} claimed 1 hex!",
    srvSoloTimeUp: "TIME'S UP! ({duration}) FINAL SCORE: {score} POINTS!",
    durationMinSec: "{m}m {s}s",
    durationMin: "{m}m",
    durationSec: "{s}s",
    turnTimerReset: "Timer expired! Turn reset.",
    turnTimedOut: "Player {n} ran out of time! Turn passed.",
    turnSameScreen: "{side}'S TURN (PASS TO PLAYER {n})",
    turnYours: "YOUR TURN ({side})",
    turnOther: "{side}'S TURN",
    turnChallengeDone: "CHALLENGE COMPLETED!",
    sysSoloFinal: "All 37 Hexes Captured! Final Score: {score} Points!",
    turnDraw: "GAME OVER: DRAW!",
    turnBlueWins: "BLUE SIDE WINS!",
    turnRedWins: "RED SIDE WINS!",
    sysFinalScore: "Final Score: Blue Side [{p1}] - Red Side [{p2}]",
    srvSoloComplete: "CONGRATULATIONS! ALL 37 HEXES CAPTURED! FINAL SCORE: {score} POINTS!",
    srvDailyTimeUp: "TIME'S UP! (2m 30s) FINAL SCORE: {score} POINTS!",
    sysReviewMode: "Review Mode: Inspect the board and territory. Click 'MATCH OPTIONS' in the top right to reopen the menu.",
    sysOpponentWantsRestart: "Opponent wants to restart the game! Open MENU to accept.",
    sysRestartVoteRegistered: "Restart vote registered. Waiting for opponent... ({votes}/{needed})",
    sharedSubDaily: "Today's Worldwide Challenge Result",
    sharedSubSolo: "Single Player High Score Run",
    sharedSubDuel: "2-Player Match Outcome",
    sharedDuelDetails: "Blue Side: {p1} Hexes  vs  Red Side: {p2} Hexes",
    sharedTagDaily: "DAILY GRID",
    sharedTagSolo: "SOLO-BOLO",
    sharedTagScore: "SCORE: {score}",
    sharedTagHexes: "37 HEXES",
    sharedTagBlue: "BLUE: {p1} HEXES",
    sharedTagRed: "RED: {p2} HEXES",
    shareTextSolo: "⚔️ RIFT POSSESSION ({mode})\n👑 Score: {score} Points | 37/37 Hexes Cleared!\n🔗 View Result & Play: {url}",
    shareTextDuel: "⚔️ RIFT POSSESSION Match Results\n🏆 Outcome: {outcome}\n🔵 Blue Side: {p1} Hexes vs 🔴 Red Side: {p2} Hexes\n🔗 View Outcome & Duel: {url}",
    shareOutcomeDraw: "🤝 DRAW",
    shareOutcomeBlue: "🔵 BLUE SIDE WINS",
    shareOutcomeRed: "🔴 RED SIDE WINS",
    shareInviteTitle: "Duel me in Rift Possession!",
    shareInviteText: "Join my Rift Possession match using Room Code: {code}",
    shareResultsTitle: "Rift Possession Results",
    lockedTag: "Locked",
    endgameSoloSubtitleRank: "{sub} {rank}",
    timeMinSec: "{m}m {s}s",
    timeSec: "{s}s",

    // Criteria Names (Values)
    crit: {
      // Regions
      "Ionia": "Ionia",
      "Noxus": "Noxus",
      "Piltover": "Piltover",
      "Zaun": "Zaun",
      "Demacia": "Demacia",
      "Freljord": "Freljord",
      "Shurima": "Shurima",
      "Shadow Isles": "Shadow Isles",
      "Bilgewater": "Bilgewater",
      "Bandle City": "Bandle City",
      "Targon": "Targon",
      "Void": "Void",
      "Ixtal": "Ixtal",
      "Runeterra": "Runeterra",

      // Roles
      "Fighter": "Fighter",
      "Mage": "Mage",
      "Tank": "Tank",
      "Marksman": "Marksman",
      "Assassin": "Assassin",
      "Support": "Support",

      // Resources
      "Mana": "Mana",
      "Manaless": "Manaless",
      "Energy": "Energy",

      // Range
      "Melee": "Melee",
      "Ranged": "Ranged",

      // Gender
      "Male": "Male",
      "Female": "Female",
      "Indeterminate": "Other / Other",

      // Species
      "Human": "Human",
      "Monster/Beast": "Monster/Beast",
      "Aspect/Celestial": "Aspect/Celestial",
      "Undead/Spirit": "Undead/Spirit",
      "Yordle": "Yordle",
      "Vastaya": "Vastaya",
      "Golem/Construct": "Golem/Construct",
      "Darkin": "Darkin",

      // Mechanics
      "Knockup": "Knockup / Knockback",
      "Stun": "Stun",
      "Shield": "Shield",
      "Dash": "Dash",
      "Root": "Root",
      "True Damage": "True Damage",
      "Stealth": "Stealth",
      "Global Ult": "Global Ult",
      "Fear": "Fear",
      "Silence": "Silence",
      "Charm": "Charm",
      "Suppression": "Suppression",
      "Taunt": "Taunt",
      "Blind": "Blind",
      "Revive": "Revive",

      // Years
      "Released 2009-2013": "Released 2009-2013",
      "Released 2014-2018": "Released 2014-2018",
      "Released 2019-2023": "Released 2019-2023",
      "Released 2024+": "Released 2024+",

      // Skin Lines
      "Spirit Blossom": "Spirit Blossom",
      "PROJECT": "PROJECT",
      "High Noon": "High Noon",
      "Star Guardian": "Star Guardian",
      "Blood Moon": "Blood Moon",
      "Pool Party": "Pool Party",
      "Dark Star": "Dark Star",
      "Coven": "Coven",
      "Battle Academia": "Battle Academia",
      "HEARTSTEEL": "HEARTSTEEL",
      "K/DA": "K/DA",
      "SKIN:True Damage": "True Damage",
      "Arcana": "Arcana",
      "Anima Squad": "Anima Squad",
      "Empyrean": "Empyrean",
      "Elderwood": "Elderwood",
      "Winterblessed": "Winterblessed",
      "Arcade": "Arcade",
      "Porcelain": "Porcelain",
      "Sentinel / Ruined": "Sentinel / Ruined",
      "Battlecast": "Battlecast",
      "Dragonslayer": "Dragonslayer",
      "Fright Night": "Fright Night",
      "Astronaut": "Astronaut",
      "Debonair": "Debonair",
      "Cafe Cuties": "Cafe Cuties",
      "Inkshadow": "Inkshadow"
    }
  },
  tr: {
    // Start Screen / Main Menu
    lobbyBadge: "LOL IZGARA STRATEJİSİ",
    lobbyTitle: "RIFT POSSESSION",
    lobbySubtitle: "League of Legends şampiyonlarıyla hex kriterlerini ele geçir",
    howToPlayBtn: "NASIL OYNANIR & KURALLAR",
    modeSameScreenTitle: "Aynı Ekran",
    modeSameScreenDesc: "2 Oyuncu bu cihazda sırayla oynar",
    modeOnlineSummonersTitle: "Çevrimiçi Sihirdarlar",
    modeOnlineSummonersDesc: "Eşleşen ayarlarla çevrimiçi bir rakip bul",
    modeOnlineFriendTitle: "Arkadaşla Oyna",
    modeOnlineFriendDesc: "Düello yapmak için özel Oda Kodu oluştur veya gir",
    modeSoloTitle: "Tek Başına (Solo-Bolo)",
    modeSoloDesc: "Tek kişilik yüksek skor mücadelesi. Kombo puanları için hex'leri tekrar ele geçir!",
    modeDailySoloTitle: "Günün Solo Mücadelesi",
    modeDailySoloDesc: "Tüm dünyada her gün aynı hex ızgarası! Liderlik tablosu için yarış.",

    // Options Screen
    badgeLocalPlay: "YEREL OYUN",
    badgeMatchmaking: "EŞLEŞTİRME",
    badgePrivateDuel: "ÖZEL DÜELLO",
    badgeSoloChallenge: "SOLO MÜCADELE",
    badgeDailyChallenge: "GÜNLÜK MÜCADELE",
    modeOnlineSummonersSub: "Bu ayarlarla çevrimiçi bir rakip bul",
    modeOnlineFriendSub: "Arkadaşınla düello yapmak için aynı oda kodu ve ayarları girin",
    modeSoloSub: "37 hex'in tamamını ele geçir. Hex'leri tekrar almak kombo puanı kazandırır!",
    modeDailySoloSub: "Bugünün ortak haritası! 37 hex'i tamamlayıp liderlik tablosuna adını yazdır.",
    btnStartSameScreen: "AYNI EKRANDA BAŞLA",
    btnFindOpponent: "RAKİP BUL",
    btnJoinCreateRoom: "ODAYA KATIL / OLUŞTUR",
    btnStartSoloBolo: "SOLO-BOLO BAŞLAT",
    btnStartDailySolo: "GÜNLÜK MÜCADELEYİ BAŞLAT",
    btnCreateFriendLobby: "ODA OLUŞTUR & ARKADAŞINI BEKLE",
    btnJoinFriendGame: "MAÇA KATIL",
    roomCodeLabel: "Oda Kodu",
    roomCodePlaceholder: "ODA KODU GİRİN (örn. K7M2QX)",
    roomCodeHint: "Arkadaşınızın sizinle paylaştığı oda kodunu girerek maça katılın veya izleyin.",
    nicknameLabel: "Sihirdar Adı",
    nicknamePlaceholder: "SİHİRDAR ADI (örn. Faker)",
    nicknameHint: "Vadideki 37 hex'i tamamladığında adın günlük liderlik tablosuna kaydedilir!",
    dailyLeaderboardBadge: "GÜNLÜK SIRALAMA",
    dailyLeaderboardTitle: "GÜNÜN VADİ EFSANELERİ",
    colRank: "#",
    colSummoner: "SİHİRDAR",
    colScore: "SKOR",
    colTime: "SÜRE",
    leaderboardEmpty: "Bugün henüz kaydedilmiş bir skor yok. Vadiyi fetheden ilk sihirdar sen ol!",
    leaderboardResetNote: "Her gün 00:00 UTC'de tüm dünyada aynı yeni haritayla sıfırlanır.",
    endgameBtnLeaderboard: "Günlük Liderlik",
    endgameLeaderboardSub: "Bugünün en yüksek skorlu sihirdarlarını görüntüle",
    spectatorStatus: "MAÇ İZLENİYOR (YALNIZCA İZLEYİCİ)",
    tabCreateRoom: "ODA OLUŞTUR",
    tabJoinRoom: "KODLA KATIL",
    generatedRoomCodeLabel: "Oda Kodunuz",
    createRoomHint: "Lobiyi oluşturduğunuzda benzersiz bir oda kodu üretilir. Lobiyi oluşturup arkadaşınızı davet edin!",
    waitingBadge: "MAÇ LOBİSİ",
    waitingTitle: "RAKİP BEKLENİYOR",
    waitingSubtitle: "Başlamak için oda kodunu veya davet bağlantısını arkadaşınla paylaş",
    waitingRoomCodeLabel: "ODA KODU",
    btnCopyCode: "Kodu Kopyala",
    btnShareInviteLink: "DAVET LİNKİNİ PAYLAŞ",
    waitingPlayerStatus: "2. oyuncunun katılması bekleniyor... (1/2)",
    waitingCancelBtn: "← LOBİDEN AYRIL",
    inviteLinkCopiedToast: "Davet bağlantısı panoya kopyalandı!",
    codeCopiedToast: "Oda kodu panoya kopyalandı!",
    roomCodePending: "Oda oluşturulunca burada görünür",
    roomCodeInvalid: "Geçerli, 6 karakterlik bir oda kodu girin.",
    friendCreatingRoom: "Odanız oluşturuluyor...",
    friendJoiningRoom: "{code} odasına bağlanılıyor...",
    friendInvitedToRoom: "{code} odasına davet edildiniz. Başlamak için MAÇA KATIL'a tıklayın!",
    err_ROOM_NOT_FOUND: "Oda bulunamadı! Oda kodunu kontrol edip tekrar deneyin.",
    err_SETTINGS_LOCKED: "Oyun başladıktan sonra ayarlar değiştirilemez!",
    err_DAILY_NO_REMATCH: "Günlük Meydan Okuma yalnızca bir kez oynanabilir. Rövanş yok!",
    err_INVALID_REQUEST: "Geçersiz istek!",
    err_SERVER_BUSY: "Sunucu şu an yoğun. Lütfen biraz sonra tekrar deneyin.",
    connectionLost: "Bağlantı kesildi. Devam etmek için sayfayı yenileyin.",
    tooManyConnections: "Ağından çok fazla bağlantı kuruldu. Lütfen daha sonra tekrar dene.",
    err_AUTH_REQUIRED: "Oturumun doğrulanamadı. Yeniden bağlanılıyor...",
    err_GAME_OVER: "Oyun zaten bitti.",
    err_SESSION_REPLACED: "Oyun başka bir sekmede açıldı. Burada oynamak için bu sayfayı yenile.",
    btnReloadPage: "YENİLE",
    timerPaused: "Duraklatıldı",
    sessionResumed: "Yeniden bağlandın. Oyunun kaldığı yerden devam ediyor.",
    joinRulesHostHint: "Maç kurallarını oda sahibi belirler. Odaya katılınca kuralları göreceksin.",
    rulesSummary: "Kurallar: Zincirleme {chain} · Kilit {lock} · Süre {timer}",
    rulesOn: "AÇIK",
    rulesOff: "KAPALI",
    rulesTimerUnlimited: "Sınırsız",
    rulesSecondsSuffix: " sn",
    opponentDisconnectedCountdown: "Rakibin bağlantısı koptu. {seconds} sn içinde dönmezse kazanırsın.",
    opponentReconnected: "Rakip geri döndü.",
    opponentLeftMsg: "Rakibin bağlantısı kesildi.",
    opponentLeftBanner: "Rakip maçtan ayrıldı ya da bağlantısı koptu.",
    endgameForfeitWin: "HÜKMEN GALİBİYET",
    endgameForfeitWinSub: "Rakip zamanında dönmedi - hükmen galibiyet.",
    endgameForfeitLoss: "HÜKMEN YENİLGİ",
    endgameForfeitLossSub: "Zamanında dönmediğin için hükmen yenilgi aldın.",
    endgameForfeitLeftWinSub: "Rakip oyundan ayrıldı - hükmen galibiyet.",
    endgameForfeitLeftLossSub: "Oyundan ayrıldın - hükmen yenilgi.",
    leaveForfeitConfirm: "Süren bir online maçtan ayrılmak hükmen yenilgi sayılır ve maçı kaybedersin. Yine de ayrılmak istiyor musun?",
    err_DAILY_ALREADY_PLAYED: "Bugünkü Günlük Meydan Okumayı zaten oynadın. Yarın tekrar gel!",
    serverWaking: "Sunucu uyandırılıyor… bu bir dakikaya kadar sürebilir",
    playerRateLimited: "Ağından şu an çok fazla yeni oyuncu oluşturuldu. Oynamaya devam edebilirsin ama skorun kaydedilmez.",
    nicknameInvalid: "Geçersiz takma ad. Özel kontrol karakteri içermeyen 1-16 karakter kullan.",
    dailyPlayedSummary: "Bugün oynadın: {score} puan, sıra #{rank}",
    dailyPlayedSummaryNoRank: "Bugün oynadın: {score} puan",
    dailyRunInProgress: "Bugünkü denemen zaten başladı.",
    endgameDailyRank: "Bugünkü sıran: #{rank}",
    matchRulesHeading: "Maç Kuralları",
    hexChainingTitle: "Hex Zincirleme",
    hexChainingDesc: "Hamleler sadece sahip olunan hex'lerin komşularına yapılabilir",
    champLockingTitle: "Şampiyon Kilitleme",
    champLockingDesc: "Kullanılan şampiyonlar bir daha kullanılamaz",
    turnTimerTitle: "Tur Süresi",
    turnTimerDesc: "Her tur için verilen süre",
    timer30s: "30 Saniye",
    timer60s: "1 Dakika",
    timerUnlimited: "Sınırsız",
    timer2m30s: "2dk 30sn (Sabit)",
    dailySoloRulesFixed: "Zincirleme: AÇIK | Kilitleme: AÇIK | Toplam Süre: 2dk 30sn (Küresel Standart)",
    dailyPlayedAlready: "Bugünkü Günlük Solo Mücadelesini zaten tamamladın! Skor tablosunu incele veya yarın tekrar dene.",
    dailyOnceWarning: "Bilgi: Günlük mücadele oyuncu başına günde yalnızca 1 defa oynanabilir.",
    backBtn: "← GERİ",
    startGameBtn: "OYUNU BAŞLAT",

    // How to Play Modal
    guideBadge: "SİHİRDAR REHBERİ",
    guideTitle: "RIFT POSSESSION NASIL OYNANIR",
    guideSubtitle: "Stratejik şampiyon bilginle 37 hex'lik haritaya hükmet",
    guideStep1Title: "Amaç & Hex Izgarası",
    guideStep1Text: "Oyun tahtası, 3 yarıçaplı bir ızgarada düzenlenmiş 37 altıgen kareden oluşur. Her hex belirli bir kategori kriterine sahiptir (Bölge, Rol, Kostüm Serisi, Mekanik, Tür, Çıkış Yılı, Kaynak, Menzil veya Cinsiyet). Amacın rakibinden daha fazla hex ele geçirmektir!",
    guideStep2Title: "Tur Nasıl Oynanır",
    guideRule1Title: "Hex Seç:",
    guideRule1Desc: "Izgara üzerinde uygun bir kareye tıkla.",
    guideRule2Title: "Geçerli Bir Şampiyon Yaz:",
    guideRule2Desc: "O karenin koşulunu karşılayan bir League şampiyonunun adını yaz (örn. Ionia, True Damage, Spirit Blossom, Yordle) ve Gönder'e bas.",
    guideRule3Title: "Hex Ele Geçirildi:",
    guideRule3Desc: "Kare, takımının rengine boyanır ve şampiyonun görseli yerleşir!",
    guideStep3Title: "Özel Maç Kuralları (Ayarlar)",
    guideRuleChainingBadge: "HEX ZİNCİRLEME",
    guideRuleChainingDesc: "AÇIK olduğunda, ilk turdan sonra sadece önceden ele geçirdiğin karelere komşu (bitişik) bir hex seçebilirsin. KAPALI olduğunda tüm tahtadan serbestçe seçim yapabilirsin.",
    guideRuleLockingBadge: "ŞAMPİYON KİLİTLEME",
    guideRuleLockingDesc: "AÇIK olduğunda, bir şampiyon başarılı şekilde kullanıldığında kilitlenir ve maç boyunca hiçbir oyuncu tarafından tekrar seçilemez.",
    guideStep4Title: "Oyun Modları",
    guideModeSameScreenTitle: "Aynı Ekran:",
    guideModeSameScreenDesc: "Tek bir cihazda sırayla oynanan düello.",
    guideModeOnlineSummonersTitle: "Çevrimiçi Sihirdarlar:",
    guideModeOnlineSummonersDesc: "Çevrimiçi gerçek oyuncularla otomatik eşleşme.",
    guideModeOnlineFriendTitle: "Arkadaşla Oyna:",
    guideModeOnlineFriendDesc: "Özel Oda Kodu girerek arkadaşınla düello yap.",
    guideModeSoloTitle: "Tek Başına (Solo-Bolo):",
    guideModeSoloDesc: "Kareleri tekrar tekrar ele geçirerek kombo puanı topla ve en yüksek rekoru kır!",
    dontShowAgain: "Bir daha otomatik gösterme",
    enterTheRiftBtn: "VADİYE GİR",

    // In-Game Menu Modal
    menuBadge: "OYUN MENÜSÜ",
    menuTitle: "OYUN DURDURULDU",
    menuSubtitle: "Bir eylem seçin",
    menuResumeMain: "Oyuna Dön",
    menuResumeSub: "Mevcut maça geri dön ve oynamaya devam et",
    menuRestartMain: "Yeniden Başlat",
    menuRestartSub: "Yeni bir tahta ve mevcut kurallarla maçı baştan başlat",
    menuExitMain: "Menüye Dön",
    menuExitSub: "Bu arenadan ayrıl ve mod seçimine dön",

    // Statistics Modal
    statsBadge: "MAÇ SONU RAPORU",
    statsTitle: "MAÇ İSTATİSTİKLERİ",
    statsSubtitle: "Karşılaştırmalı performans ve taktiksel analizler",
    statsSectionChamps: "SEÇİLEN VE OYNANAN ŞAMPİYONLAR",
    statsSectionHighlights: "TAKTİKSEL ÖNE ÇIKANLAR",
    closeReturnBtn: "KAPAT VE DÖN",
    statsSoloSummaryHeader: "👑 SOLO-BOLO PERFORMANS ÖZETİ",
    statFinalScore: "Son Skor",
    statBoardProgress: "Tahta İlerlemesi",
    statClaimedFull: "Hex Ele Geçirildi (%100)",
    statTotalTimeElapsed: "Geçen Toplam Süre",
    statTotalTimeUsed: "Kullanılan Toplam Süre",
    statUniqueChamps: "Oynanan Farklı Şampiyon",
    statLargestCombo: "En Büyük Çoklu Hex Kombosu",
    statAvgPointsMove: "Hamle Başına Ortalama Puan",
    statHexesOccupied: "Sahip Olunan Hex Sayısı",
    statChampsDrafted: "Kullanılan Şampiyon Sayısı",
    statTerritoryRetaken: "Geri Alınan Bölge",
    statLargestChain: "En Büyük Kombo / Zincir",
    statTimeoutsIncurred: "Süre Aşımı Sayısı",
    statSummonerRoster: "Sihirdar Şampiyon Havuzu",
    statChampsUsed: "Kullanılan Şampiyon",
    statPool: "Havuzu",
    statPlayer1Blue: "OYUNCU 1 (MAVİ)",
    statPlayer2Red: "OYUNCU 2 (KIRMIZI)",
    statBlueSide: "🔵 MAVİ TARAF",
    statRedSide: "🔴 KIRMIZI TARAF",
    statHexWord: "hex",
    statHexInOneTurn: "tek turda hex",
    statPtsWord: "puan",
    hlRiftConquerorTitle: "Vadi Fatihi",
    hlRiftConquerorDesc: "37 hex'in tamamını ele geçirerek tam {pts} puan topladı!",
    hlComboMasterTitle: "Kombo Ustası",
    hlComboMasterDesc: "Tek bir hamlede {chain} hex'i peş peşe zincirledi!",
    hlPacePrecisionTitle: "Hız ve İsabet",
    hlPacePrecisionDesc: "Mücadelenin tamamını {time} sürede başarıyla bitirdi.",
    hlLolKnowledgeTitle: "Derin LoL Bilgisi",
    hlLolKnowledgeDesc: "{count} farklı şampiyon kriteri eşleşmesinden faydalandı.",
    hlSpeedDemonTitle: "Hız Şeytanı: {side}",
    hlSpeedDemonDesc: "{time2} yerine toplam {time1} düşünme süresiyle hamlelerini daha hızlı tamamladı.",
    hlHexReclaimerTitle: "Bölge Geri Alıcısı: {side}",
    hlHexReclaimerDesc: "Rakibinden {retaken} hex'lik bölgeyi geri çaldı!",
    hlEvenTurfWarTitle: "Dengeli Bölge Savaşı",
    hlEvenTurfWarDesc: "Her iki taraf da çetin bir mücadeleyle {retaken}'şer hex çaldı!",
    hlChainMaestroTitle: "Zincir Maestrosu: {side}",
    hlChainMaestroDesc: "Tek bir hamlede devasa {chain} hex'lik vuruş gerçekleştirdi!",
    hlEqualPrecisionTitle: "Eşit Ustalık",
    hlEqualPrecisionDesc: "İki oyuncu da en yüksek {chain} hex'lik hamle başarısına ulaştı!",
    hlRosterScholarTitle: "Şampiyon Alimi: {side}",
    hlRosterScholarDesc: "{count} farklı şampiyondan oluşan daha geniş bir havuz kullandı.",
    hlClockDisciplineTitle: "Kusursuz Süre Disiplini",
    hlClockDisciplineDesc: "Maç boyunca her iki sihirdar da hiç süre aşımına uğramadı!",
    hlDisciplinedSummonerTitle: "Disiplinli Sihirdar: {side}",
    hlDisciplinedSummonerDesc: "Süre disiplinini koruyarak daha az süre aşımı yaşadı.",

    // Post-Match / Endgame Modal & Best Champions Modal
    headerBtnMatchOptions: "MAÇ SEÇENEKLERİ",
    endgameVictory: "ZAFER",
    endgameDefeat: "BOZGUN",
    endgameDraw: "BERABERE",
    endgameBlueSideWins: "MAVİ TARAF KAZANDI",
    endgameRedSideWins: "KIRMIZI TARAF KAZANDI",
    endgameChallengeCompleted: "MÜCADELE TAMAMLANDI",
    endgameMatchCompleted: "MAÇ TAMAMLANDI",
    endgameDuelFinished: "DÜELLO BİTTİ",
    endgameRiftCleared: "VADİ TEMİZLENDİ!",
    endgameChooseNextStep: "Bir sonraki adımı seçin",
    endgameSoloSubtitle: "Solo-Bolo mücadelesi bitti. Skorunu ve analizlerini incele.",
    endgameSameScreenSubtitle: "Aynı Ekran maçı sonuçlandı.",
    endgameHexesLabel: "HEX",
    endgameTotalSoloPoints: "TOPLAM SOLO PUANI",
    endgameHexesClaimed: "ELE GEÇİRİLEN HEX",
    endgameBtnRematch: "Rövanş",
    endgameRematchSub: "Mevcut kurallarla tekrar oyna (Her iki oyuncu da onaylamalıdır)",
    endgameRematchSubSolo: "Yeni bir tahtada taze bir Solo-Bolo koşusu başlat",
    endgameRematchSubSameScreen: "Bu ayarlarla bir maç daha yap",
    endgameRematchRequestedWait: "Rövanş istendi! Rakip bekleniyor...",
    endgameRematchYouVoted: "Rövanş oyu verdin. Rakip bekleniyor... ({votes}/{needed})",
    endgameRematchOpponentWants: "Rakip rövanş istiyor! Başlamak için \"Rövanş\"a bas! ({votes}/{needed})",
    endgameBtnBestChamps: "En İyi Şampiyonlar",
    endgameBestChampsSub: "Bu tahta düzeni ve kurallar için en ideal şampiyonlar",
    endgameBestChampsSubRules: "Bu tahta için en ideal şampiyonlar (Hex Zincirleme: {chaining})",
    endgameBtnStatistics: "İstatistikler",
    endgameStatisticsSub: "Hex kontrolü, şampiyon havuzu, geri almalar ve taktiksel veriler",
    endgameBtnReview: "İncele",
    endgameReviewSub: "Haritayı, karoları ve ele geçirilen bölgeleri serbestçe incele",
    endgameBtnShare: "Sonuçları Paylaş",
    endgameShareSub: "Maç sonucunu ve hex skorunu kopyala",
    endgameShareCopied: "Sonuçlar panoya kopyalandı!",
    sharedResultModalBadge: "MAÇ SONUCU",
    sharedResultModalTitle: "RIFT POSSESSION",
    sharedResultSoloTitle: "SOLO-BOLO MÜCADELESİ",
    sharedResultDailyTitle: "GÜNLÜK SOLO MÜCADELE",
    sharedResultDuelTitle: "VADİ DÜELLOSU",
    sharedResultScoreLabel: "Skor: {score} Puan",
    sharedResultCleared: "37/37 Hex Tamamlandı",
    sharedResultWinnerBlue: "MAVİ TAKIM KAZANDI",
    sharedResultWinnerRed: "KIRMIZI TAKIM KAZANDI",
    sharedResultDraw: "BERABERE",
    sharedResultPlayNow: "RIFT POSSESSION OYNA",
    endgameBtnMenu: "Menüye Dön",
    endgameMenuSub: "Oturumdan çık ve oyun modları ekranına dön",
    footerFollowHeading: "DAHA FAZLA OYUN İÇİN BİZİ TAKİP EDİN",
    footerPrivacy: "Gizlilik",
    footerContact: "İletişim",
    footerTerms: "Kullanım Koşulları",
    // Riot Games' mandatory legal wording is intentionally kept in English in every language
    footerRiotDisclaimer: "Rift Possession, Riot Games'in \"Legal Jibber Jabber\" politikası kapsamında, Riot Games'e ait varlıklar kullanılarak oluşturulmuştur. Riot Games bu projeyi onaylamaz ve desteklemez. Rift Possession, Riot Games tarafından onaylanmamıştır ve Riot Games'in ya da Riot Games varlıklarının üretiminde veya yönetiminde resmî olarak yer alan hiç kimsenin görüşlerini veya fikirlerini yansıtmaz. Riot Games ve ilgili tüm varlıklar, Riot Games, Inc.'in ticari markaları veya tescilli ticari markalarıdır.",
    footerLegal: "Tüm logolar ve markalar ilgili sahiplerinin mülkiyetindedir ve yalnızca tanımlama amacıyla kullanılır",

    // Best Champions Modal
    bestChampsBadge: "TAKTİKSEL İSTİHBARAT",
    bestChampsTitle: "EN İDEAL ŞAMPİYONLAR",
    bestChampsRulesNote: "Bu maçın tahta düzeni ve Hex Zincirleme kuralı {chaining} baz alınarak hesaplandı.",
    bestChampsChainingOn: "AÇIK (Kesintisiz İlerleme)",
    bestChampsChainingOff: "KAPALI (Yalnızca Bitişik Komşular)",
    bestChampsSearchPlaceholder: "Şampiyon adı ara...",
    bestChampsShowingCount: "{total} şampiyon içinden {count} tanesi gösteriliyor",
    bestChampsNoMatches: "Eşleşen şampiyon bulunamadı.",
    bestChampsMaxSingleMove: "Tek Hamlede Maksimum",
    bestChampsHexSingle: "Hex",
    bestChampsHexPlural: "Hex",
    bestChampsBestPlacement: "En iyi yerleşim: {crit} | Tahtada toplam eşleşme: {count}",
    bestChampsMatchesBoard: "Tahtada {count} karo ile eşleşiyor",

    // Category Type Names
    cat_REGION: "Bölge",
    cat_ROLE: "Rol",
    cat_SKIN: "Kostüm Serisi",
    cat_SPECIES: "Tür",
    cat_MECH: "Mekanik",
    cat_RESOURCE: "Kaynak",
    cat_RANGE: "Menzil",
    cat_GENDER: "Cinsiyet",
    cat_YEAR: "Çıkış Yılı",

    // Category Tags & UI
    skinTag: "Kostüm",
    selectedPrefix: "Seçilen: ",
    selectedNone: "Yok",

    // Static page chrome, in-game HUD, status line, server-message mappings, share texts
    selectLanguage: "Dili seç",
    legalNavLabel: "Yasal",
    docTitle: "Rift Possession - LoL Altıgen Strateji Oyunu",
    docDescription: "Tarayıcıda oynanan League of Legends altıgen bölge stratejisi oyunu. Bölge, rol, kostüm ve mekaniğe uyan şampiyonları seç.",
    roomWord: "ODA",
    turnWaitingMatch: "Maç bekleniyor...",
    sysWaitingOpponent: "Rakibin bağlanması bekleniyor...",
    opponentWantsRestartBadge: "Rakip yeniden başlatmak istiyor",
    headerBtnMenu: "MENÜ",
    liveMatch: "CANLI MAÇ",
    p1Title: "MAVİ TARAF",
    p2Title: "KIRMIZI TARAF",
    soloBoardProgress: "TAHTA İLERLEMESİ",
    soloPointsTitle: "SOLO PUAN",
    ptsLabel: "PUAN",
    ptsValue: "{pts} PUAN",
    champInputPlaceholder: "Hex'i almak için şampiyon adını yaz...",
    claimBtn: "ELE GEÇİR",
    reopenEndgameTitle: "Maç sonu seçeneklerini yeniden aç",
    closeBtn: "KAPAT",
    lbToday: "BUGÜN",
    lbModalDate: "{date} • DÜNYANIN EN İYİ OYUNCULARI",
    lbLoading: "Skorlar yükleniyor...",
    lbSummonerFallback: "Sihirdar",
    lbScorePts: "{score} puan",
    hostControlsTitle: "1. Oyuncu (kurucu) tarafından belirlenir",
    menuRestartSubLocal: "Maçı yeni bir tahtayla hemen yeniden başlat",
    menuRestartSubVote: "Mevcut rakiple maçı yeniden başlatmak için oy ver",
    sysRestartingLocal: "Maç yeni tahtayla yeniden başlatılıyor...",
    sysRestartVoted: "Maçı yeniden başlatmak için oy verdin. Rakip bekleniyor...",
    matchmakingSearching: "Aynı kurallara sahip bir rakip aranıyor...",
    matchmakingCancelledMsg: "Eşleşme iptal edildi.",
    matchFoundMsg: "Rakip bulundu! Arenaya bağlanılıyor...",
    sysDailyActive: "Günlük Solo Mücadele başladı! Skorunun liderlik tablosuna kaydedilmesi için 37 hex'in tamamını ele geçir.",
    sysSoloActive: "Solo-Bolo başladı! Kombo puanı için hex'leri farklı şampiyonlarla yeniden ele geçir.",
    sysSameScreenActive: "Aynı Ekran modu başladı! Mavi Taraf ve Kırmızı Taraf bu cihazı paylaşıyor.",
    sysConnectedHost: "Mavi Taraf (kurucu) olarak bağlandın. Rakip bekleniyor...",
    sysConnectedGuest: "Kırmızı Taraf (misafir) olarak bağlandın. Rakip bekleniyor...",
    sysDailyStart: "Günlük Mücadele başladı! 37 hex'in tamamını ele geçir! (Süre: {timer})",
    sysSoloStart: "Solo-Bolo: 37 hex'in tamamını ele geçir! Yeniden ele geçirmeler kombo puanı kazandırır. (Süre: {timer})",
    sysMatchNotStarted: "Maç henüz başlamadı.",
    sysSpectatingViewOnly: "Bu maçı izliyorsun (yalnızca izleme).",
    sysNotYourTurn: "Sıra sende değil!",
    sysHexClaimed: "Bu hex zaten ele geçirilmiş!",
    sysMoveOk: "Harika! {champ} ile {count} hex ele geçirildi (+{pts} puan)!",
    comboGain: "+{pts} PUAN ({count} HEX)",
    comboPenalty: "-{pts} PUAN (Hata #{n})",
    sysPenalty: "{reason} (Ceza: -{pts} puan)",
    rejInvalidChampionSolo: "Geçersiz şampiyon! Tekrar dene.",
    rejInvalidChampionVersus: "Geçersiz şampiyon! Sıra geçiyor.",
    rejAlreadyPlayed: "Bu şampiyon bu hex'te zaten denendi! Başka bir şampiyon kullan.",
    rejLockedSolo: "Şampiyon zaten kilitli! Başka birini dene.",
    rejLockedVersus: "Şampiyon zaten kilitli! Sıra geçiyor.",
    rejMismatchSolo: "Kriter uyuşmuyor! Tekrar dene.",
    rejMismatchVersus: "Kriter uyuşmuyor! Sıra geçiyor.",
    srvTargetNotFound: "Hedef hex bulunamadı!",
    srvTargetNotNeutral: "Hedef, sahipsiz ve tarafsız bir hex olmalı!",
    rejAlreadyPlayedNamed: "{champ} bu hex'te zaten denendi! Başka bir şampiyon kullan.",
    turnClaimed: "{champ} {count} hex ele geçirdi!",
    turnClaimedOne: "{champ} 1 hex ele geçirdi!",
    srvSoloTimeUp: "SÜRE DOLDU! ({duration}) FİNAL SKORU: {score} PUAN!",
    durationMinSec: "{m}dk {s}sn",
    durationMin: "{m}dk",
    durationSec: "{s}sn",
    turnTimerReset: "Süre doldu! Tur sıfırlandı.",
    turnTimedOut: "{n}. oyuncunun süresi doldu! Sıra geçti.",
    turnSameScreen: "SIRA: {side} (CİHAZI {n}. OYUNCUYA VER)",
    turnYours: "SIRA SENDE ({side})",
    turnOther: "SIRA: {side}",
    turnChallengeDone: "MÜCADELE TAMAMLANDI!",
    sysSoloFinal: "37 hex'in tamamı ele geçirildi! Final skoru: {score} puan!",
    turnDraw: "OYUN BİTTİ: BERABERE!",
    turnBlueWins: "MAVİ TARAF KAZANDI!",
    turnRedWins: "KIRMIZI TARAF KAZANDI!",
    sysFinalScore: "Final skoru: Mavi Taraf [{p1}] - Kırmızı Taraf [{p2}]",
    srvSoloComplete: "TEBRİKLER! 37 HEX'İN TAMAMI ELE GEÇİRİLDİ! FİNAL SKORU: {score} PUAN!",
    srvDailyTimeUp: "SÜRE DOLDU! (2dk 30sn) FİNAL SKORU: {score} PUAN!",
    sysReviewMode: "İnceleme Modu: Tahtayı ve bölgeleri incele. Menüyü yeniden açmak için sağ üstteki 'MAÇ SEÇENEKLERİ' düğmesine tıkla.",
    sysOpponentWantsRestart: "Rakip oyunu yeniden başlatmak istiyor! Kabul etmek için MENÜ'yü aç.",
    sysRestartVoteRegistered: "Yeniden başlatma oyun kaydedildi. Rakip bekleniyor... ({votes}/{needed})",
    sharedSubDaily: "Bugünün Dünya Çapındaki Mücadele Sonucu",
    sharedSubSolo: "Tek Kişilik Yüksek Skor Denemesi",
    sharedSubDuel: "2 Kişilik Maç Sonucu",
    sharedDuelDetails: "Mavi Taraf: {p1} Hex  -  Kırmızı Taraf: {p2} Hex",
    sharedTagDaily: "GÜNLÜK TAHTA",
    sharedTagSolo: "SOLO-BOLO",
    sharedTagScore: "SKOR: {score}",
    sharedTagHexes: "37 HEX",
    sharedTagBlue: "MAVİ: {p1} HEX",
    sharedTagRed: "KIRMIZI: {p2} HEX",
    shareTextSolo: "⚔️ RIFT POSSESSION ({mode})\n👑 Skor: {score} Puan | 37/37 Hex Tamamlandı!\n🔗 Sonucu Gör & Oyna: {url}",
    shareTextDuel: "⚔️ RIFT POSSESSION Maç Sonuçları\n🏆 Sonuç: {outcome}\n🔵 Mavi Taraf: {p1} Hex - 🔴 Kırmızı Taraf: {p2} Hex\n🔗 Sonucu Gör & Düello Yap: {url}",
    shareOutcomeDraw: "🤝 BERABERE",
    shareOutcomeBlue: "🔵 MAVİ TARAF KAZANDI",
    shareOutcomeRed: "🔴 KIRMIZI TARAF KAZANDI",
    shareInviteTitle: "Rift Possession'da benimle düello yap!",
    shareInviteText: "Rift Possession maçıma Oda Kodu ile katıl: {code}",
    shareResultsTitle: "Rift Possession Sonuçları",
    lockedTag: "Kilitli",
    endgameSoloSubtitleRank: "{sub} {rank}",
    timeMinSec: "{m}dk {s}sn",
    timeSec: "{s}sn",

    // Criteria Names (Values)
    crit: {
      // Regions
      "Ionia": "Ionia",
      "Noxus": "Noxus",
      "Piltover": "Piltover",
      "Zaun": "Zaun",
      "Demacia": "Demacia",
      "Freljord": "Freljord",
      "Shurima": "Shurima",
      "Shadow Isles": "Gölge Adalar",
      "Bilgewater": "Bilgewater",
      "Bandle City": "Bandle Şehri",
      "Targon": "Targon",
      "Void": "Hiçlik",
      "Ixtal": "Ixtal",
      "Runeterra": "Runeterra",

      // Roles
      "Fighter": "Dövüşçü",
      "Mage": "Büyücü",
      "Tank": "Tank",
      "Marksman": "Nişancı",
      "Assassin": "Suikastçı",
      "Support": "Destek",

      // Resources
      "Mana": "Mana",
      "Manaless": "Manasız",
      "Energy": "Enerji",

      // Range
      "Melee": "Yakın Dövüş",
      "Ranged": "Menzilli",

      // Gender
      "Male": "Erkek",
      "Female": "Kadın",
      "Indeterminate": "Diğer",

      // Species
      "Human": "İnsan",
      "Monster/Beast": "Canavar / Yaratık",
      "Aspect/Celestial": "Suret / Kozmik",
      "Undead/Spirit": "Hortlak / Ruh",
      "Yordle": "Yordle",
      "Vastaya": "Vastaya",
      "Golem/Construct": "Golem / Yapay",
      "Darkin": "Darkin",

      // Mechanics
      "Knockup": "Havaya Savurma / Geri İtme",
      "Stun": "Sersemletme",
      "Shield": "Kalkan",
      "Dash": "Atılma",
      "Root": "Sabitleme",
      "True Damage": "Gerçek Hasar",
      "Stealth": "Görünmezlik",
      "Global Ult": "Küresel Ulti",
      "Fear": "Korkutma",
      "Silence": "Susturma",
      "Charm": "Ayartma",
      "Suppression": "Sindirme",
      "Taunt": "Kışkırtma",
      "Blind": "Kör Etme",
      "Revive": "Dirilme",

      // Years
      "Released 2009-2013": "2009-2013 Çıkışlı",
      "Released 2014-2018": "2014-2018 Çıkışlı",
      "Released 2019-2023": "2019-2023 Çıkışlı",
      "Released 2024+": "2024+ Çıkışlı",

      // Skin Lines
      "Spirit Blossom": "Ruh Çiçeği",
      "PROJECT": "KOD ADI",
      "High Noon": "Vahşi Batılı",
      "Star Guardian": "Yıldız Muhafızları",
      "Blood Moon": "Kanlı Ay",
      "Pool Party": "Havuz Partisi",
      "Dark Star": "Sonsuz Karanlık",
      "Coven": "Cadılar Meclisi",
      "Battle Academia": "Savaş Akademisi",
      "HEARTSTEEL": "HEARTSTEEL",
      "K/DA": "K/DA",
      "SKIN:True Damage": "True Damage",
      "Arcana": "Mistik",
      "Anima Squad": "Anima Timi",
      "Empyrean": "Arş Hükümdarı",
      "Elderwood": "Ağaç Ata",
      "Winterblessed": "Kışın Seçilmişi",
      "Arcade": "Arcade",
      "Porcelain": "Porselen",
      "Sentinel / Ruined": "Işık Muhafızları / Mahvolmuş",
      "Battlecast": "Savaş Makinesi",
      "Dragonslayer": "Ejderkatili",
      "Fright Night": "Dehşet Gecesi",
      "Astronaut": "Astronotlar",
      "Debonair": "Kazanova",
      "Cafe Cuties": "Tatlı Pastane",
      "Inkshadow": "Gölgedövmeli"
    }
  },
  ko: {
    // Start Screen / Main Menu
    lobbyBadge: "LOL 그리드 전략 게임",
    lobbyTitle: "RIFT POSSESSION",
    lobbySubtitle: "리그 오브 레전드 챔피언으로 헥스 조건을 점령하세요",
    howToPlayBtn: "게임 방법 & 규칙",
    modeSameScreenTitle: "동일 화면",
    modeSameScreenDesc: "한 기기에서 2명의 플레이어가 번갈아 진행합니다",
    modeOnlineSummonersTitle: "온라인 소환사",
    modeOnlineSummonersDesc: "동일한 설정의 온라인 상대와 자동 매칭합니다",
    modeOnlineFriendTitle: "친구와 함께",
    modeOnlineFriendDesc: "사용자 지정 방 코드를 입력하여 친구와 대결합니다",
    modeSoloTitle: "솔로 플레이 (Solo-Bolo)",
    modeSoloDesc: "싱글 플레이어 최고 점수 도전. 콤보 점수를 위해 타일을 다시 점령하세요!",
    modeDailySoloTitle: "일일 솔로 챌린지",
    modeDailySoloDesc: "전 세계 플레이어에게 매일 동일한 헥스 보드가 제공됩니다! 리더보드에 도전하세요.",

    // Options Screen
    badgeLocalPlay: "로컬 대전",
    badgeMatchmaking: "온라인 매칭",
    badgePrivateDuel: "비공개 듀얼",
    badgeSoloChallenge: "솔로 챌린지",
    badgeDailyChallenge: "일일 챌린지",
    modeOnlineSummonersSub: "선택한 설정으로 온라인 상대를 찾습니다",
    modeOnlineFriendSub: "친구와 대결하려면 동일한 방 코드와 규칙을 입력하세요",
    modeSoloSub: "37개 헥스를 모두 점령하세요. 재점령 시 콤보 포인트가 누적됩니다!",
    modeDailySoloSub: "오늘의 글로벌 보드! 37개 타일을 모두 점령하고 리더보드에 등록하세요.",
    btnStartSameScreen: "동일 화면 매치 시작",
    btnFindOpponent: "상대 찾기",
    btnJoinCreateRoom: "방 참여 / 생성",
    btnStartSoloBolo: "솔로 플레이 시작",
    btnStartDailySolo: "일일 챌린지 시작",
    btnCreateFriendLobby: "방 만들기 & 친구 대기",
    btnJoinFriendGame: "대결 참여",
    roomCodeLabel: "방 코드",
    roomCodePlaceholder: "방 코드 입력 (예: K7M2QX)",
    roomCodeHint: "친구가 공유한 방 코드를 입력하여 경기에 참여하거나 관전하세요.",
    nicknameLabel: "소환사 닉네임",
    nicknamePlaceholder: "닉네임 입력 (예: Faker)",
    nicknameHint: "37개 헥스를 클리어하면 일일 리더보드에 닉네임이 영구 기록됩니다!",
    dailyLeaderboardBadge: "일일 랭킹",
    dailyLeaderboardTitle: "오늘의 협곡 전설",
    colRank: "#",
    colSummoner: "소환사",
    colScore: "점수",
    colTime: "시간",
    leaderboardEmpty: "오늘 아직 등록된 기록이 없습니다. 협곡을 가장 먼저 정복해 보세요!",
    leaderboardResetNote: "매일 자정(00:00 UTC)에 전 세계 공통 신규 맵으로 갱신됩니다.",
    endgameBtnLeaderboard: "일일 순위표",
    endgameLeaderboardSub: "오늘의 전 세계 상위 랭킹 확인하기",
    spectatorStatus: "경기 관전 중 (관전 모드)",
    tabCreateRoom: "방 만들기",
    tabJoinRoom: "코드로 참여",
    generatedRoomCodeLabel: "생성된 방 코드",
    createRoomHint: "대기실을 만들면 고유한 방 코드가 생성됩니다. 대기실을 만들고 친구를 초대하세요!",
    waitingBadge: "매치 대기실",
    waitingTitle: "라이벌 소환 중",
    waitingSubtitle: "경기를 시작하려면 방 코드나 직접 초대 링크를 친구에게 공유하세요",
    waitingRoomCodeLabel: "방 코드",
    btnCopyCode: "코드 복사",
    btnShareInviteLink: "초대 링크 공유",
    waitingPlayerStatus: "2번째 플레이어 참가 대기 중... (1/2)",
    waitingCancelBtn: "← 로비 나가기",
    inviteLinkCopiedToast: "초대 링크가 클립보드에 복사되었습니다!",
    codeCopiedToast: "방 코드가 클립보드에 복사되었습니다!",
    roomCodePending: "방을 만들면 여기에 표시됩니다",
    roomCodeInvalid: "올바른 6자리 방 코드를 입력하세요.",
    friendCreatingRoom: "방을 만드는 중...",
    friendJoiningRoom: "{code} 방에 연결하는 중...",
    friendInvitedToRoom: "{code} 방에 초대되었습니다. 참가 버튼을 눌러 시작하세요!",
    err_ROOM_NOT_FOUND: "방을 찾을 수 없습니다! 방 코드를 확인한 후 다시 시도하세요.",
    err_SETTINGS_LOCKED: "게임이 시작된 후에는 설정을 변경할 수 없습니다!",
    err_DAILY_NO_REMATCH: "일일 챌린지는 한 번만 플레이할 수 있습니다. 재대결은 불가능합니다!",
    err_INVALID_REQUEST: "잘못된 요청입니다!",
    err_SERVER_BUSY: "서버가 현재 혼잡합니다. 잠시 후 다시 시도하세요.",
    connectionLost: "연결이 끊어졌습니다. 계속하려면 페이지를 새로고침하세요.",
    tooManyConnections: "네트워크에서 연결이 너무 많습니다. 나중에 다시 시도해 주세요.",
    err_AUTH_REQUIRED: "세션을 확인할 수 없습니다. 다시 연결하는 중...",
    err_GAME_OVER: "게임이 이미 끝났습니다.",
    err_SESSION_REPLACED: "이 게임이 다른 탭에서 열렸습니다. 여기서 플레이하려면 페이지를 새로고침하세요.",
    btnReloadPage: "새로고침",
    timerPaused: "일시정지",
    sessionResumed: "다시 연결되었습니다. 게임이 복원되었습니다.",
    joinRulesHostHint: "경기 규칙은 방장이 정합니다. 방에 참여하면 규칙을 확인할 수 있습니다.",
    rulesSummary: "규칙: 헥스 연결 {chain} · 챔피언 잠금 {lock} · 제한 시간 {timer}",
    rulesOn: "켜짐",
    rulesOff: "꺼짐",
    rulesTimerUnlimited: "무제한",
    rulesSecondsSuffix: "초",
    opponentDisconnectedCountdown: "상대의 연결이 끊어졌습니다. {seconds}초 안에 돌아오지 않으면 승리합니다.",
    opponentReconnected: "상대가 돌아왔습니다.",
    opponentLeftMsg: "상대의 연결이 끊어졌습니다.",
    opponentLeftBanner: "상대가 경기에서 나갔거나 연결이 끊어졌습니다.",
    endgameForfeitWin: "몰수승",
    endgameForfeitWinSub: "상대가 제시간에 돌아오지 않았습니다 - 몰수승입니다.",
    endgameForfeitLoss: "몰수패",
    endgameForfeitLossSub: "제시간에 돌아오지 않아 몰수패 처리되었습니다.",
    endgameForfeitLeftWinSub: "상대가 게임을 떠났습니다 - 몰수승입니다.",
    endgameForfeitLeftLossSub: "게임을 떠나 몰수패 처리되었습니다.",
    leaveForfeitConfirm: "진행 중인 온라인 경기를 나가면 몰수패 처리됩니다. 그래도 나가시겠습니까?",
    err_DAILY_ALREADY_PLAYED: "오늘의 일일 챌린지를 이미 플레이했습니다. 내일 다시 오세요!",
    serverWaking: "서버를 깨우는 중입니다… 최대 1분 정도 걸릴 수 있습니다",
    playerRateLimited: "현재 네트워크에서 새 플레이어가 너무 많이 생성되었습니다. 계속 플레이할 수 있지만 점수는 저장되지 않습니다.",
    nicknameInvalid: "잘못된 닉네임입니다. 특수 제어 문자 없이 1~16자로 입력하세요.",
    dailyPlayedSummary: "오늘 플레이 완료: {score}점, 순위 #{rank}",
    dailyPlayedSummaryNoRank: "오늘 플레이 완료: {score}점",
    dailyRunInProgress: "오늘의 도전이 이미 시작되었습니다.",
    endgameDailyRank: "오늘의 순위: #{rank}",
    matchRulesHeading: "경기 규칙",
    hexChainingTitle: "헥스 연결 (체이닝)",
    hexChainingDesc: "이미 점령한 자신의 타일과 인접한 타일만 선택 가능",
    champLockingTitle: "챔피언 잠금",
    champLockingDesc: "이미 사용된 챔피언은 다시 사용할 수 없습니다",
    turnTimerTitle: "턴 제한 시간",
    turnTimerDesc: "한 턴당 주어지는 시간",
    timer30s: "30초",
    timer60s: "1분",
    timerUnlimited: "무제한",
    timer2m30s: "2분 30초 (고정)",
    dailySoloRulesFixed: "체이닝: 켜짐 | 잠금: 켜짐 | 총 제한시간: 2분 30초 (전세계 표준)",
    dailyPlayedAlready: "오늘의 일일 솔로 챌린지를 이미 완료하셨습니다! 순위표를 확인하거나 내일 다시 도전하세요.",
    dailyOnceWarning: "안내: 일일 챌린지는 플레이어당 하루에 1회만 참여 가능합니다.",
    backBtn: "← 뒤로 가기",
    startGameBtn: "게임 시작",

    // How to Play Modal
    guideBadge: "소환사 설명서",
    guideTitle: "RIFT POSSESSION 플레이 방법",
    guideSubtitle: "전략적인 챔피언 지식으로 37개 헥스 그리드를 정복하세요",
    guideStep1Title: "목표 & 헥스 그리드",
    guideStep1Text: "보드는 반경 3 그리드로 배열된 37개의 육각형 타일로 구성됩니다. 각 헥스는 특정 범주 조건(지역, 역할군, 스킨 시리즈, 스킬 메커니즘, 종족, 출시 연도, 자원, 사거리, 성별)을 가집니다. 상대보다 더 많은 타일을 점령하는 것이 목표입니다!",
    guideStep2Title: "턴 진행 방식",
    guideRule1Title: "헥스 선택:",
    guideRule1Desc: "그리드에서 선택 가능한 타일을 클릭합니다.",
    guideRule2Title: "유효한 챔피언 입력:",
    guideRule2Desc: "해당 타일의 조건을 만족하는 리그 오브 레전드 챔피언 이름을 입력하고 엔터 또는 제출을 누릅니다.",
    guideRule3Title: "헥스 점령 완료:",
    guideRule3Desc: "타일이 팀 색상으로 칠해지고 챔피언의 초상화가 표시됩니다!",
    guideStep3Title: "특수 매치 규칙 (토글)",
    guideRuleChainingBadge: "헥스 연결 (체이닝)",
    guideRuleChainingDesc: "활성화(ON) 시, 첫 턴 이후에는 기존에 점령한 타일과 맞닿아 있는(인접한) 헥스만 선택할 수 있습니다. 비활성화(OFF) 시 전체 보드에서 자유롭게 선택 가능합니다.",
    guideRuleLockingBadge: "챔피언 잠금",
    guideRuleLockingDesc: "활성화(ON) 시, 챔피언이 한 번 사용되면 잠금 처리되어 경기 동안 양 플레이어 모두 다시 사용할 수 없습니다.",
    guideStep4Title: "게임 모드",
    guideModeSameScreenTitle: "동일 화면:",
    guideModeSameScreenDesc: "1대의 기기에서 번갈아 두는 로컬 듀얼 모드.",
    guideModeOnlineSummonersTitle: "온라인 소환사:",
    guideModeOnlineSummonersDesc: "온라인 실제 플레이어와 자동 매칭 모드.",
    guideModeOnlineFriendTitle: "친구와 함께:",
    guideModeOnlineFriendDesc: "사용자 지정 방 코드를 통해 친구와 1:1 대결 모드.",
    guideModeSoloTitle: "솔로 플레이 (Solo-Bolo):",
    guideModeSoloDesc: "타일을 재점령하여 콤보 점수를 쌓고 최고 기록에 도전하세요!",
    dontShowAgain: "다음번에 자동으로 표시하지 않기",
    enterTheRiftBtn: "협곡 입장",

    // In-Game Menu Modal
    menuBadge: "게임 메뉴",
    menuTitle: "일시 정지됨",
    menuSubtitle: "원하는 작업을 선택하세요",
    menuResumeMain: "게임으로 돌아가기",
    menuResumeSub: "현재 경기를 계속 진행합니다",
    menuRestartMain: "재시작",
    menuRestartSub: "현재 규칙을 유지한 채 새 보드로 재시작합니다",
    menuExitMain: "메뉴로 돌아가기",
    menuExitSub: "경기를 종료하고 모드 선택 화면으로 돌아갑니다",

    // Statistics Modal
    statsBadge: "경기 결과 보고서",
    statsTitle: "경기 통계",
    statsSubtitle: "상세 성과 및 전술 분석",
    statsSectionChamps: "기용 및 플레이된 챔피언",
    statsSectionHighlights: "전술 하이라이트",
    closeReturnBtn: "닫기 및 돌아가기",
    statsSoloSummaryHeader: "👑 솔로 플레이 성과 요약",
    statFinalScore: "최종 점수",
    statBoardProgress: "보드 점령 진행도",
    statClaimedFull: "헥스 점령 완료 (100%)",
    statTotalTimeElapsed: "총 소요 시간",
    statTotalTimeUsed: "총 사용 시간",
    statUniqueChamps: "기용된 고유 챔피언 수",
    statLargestCombo: "최대 연속 헥스 콤보",
    statAvgPointsMove: "턴당 평균 획득 점수",
    statHexesOccupied: "점령한 헥스 수",
    statChampsDrafted: "기용한 챔피언 수",
    statTerritoryRetaken: "탈환한 헥스 영토",
    statLargestChain: "최대 콤보 / 체인",
    statTimeoutsIncurred: "시간 초과 횟수",
    statSummonerRoster: "소환사 챔피언 로스터",
    statChampsUsed: "사용한 챔피언",
    statPool: "풀",
    statPlayer1Blue: "플레이어 1 (블루)",
    statPlayer2Red: "플레이어 2 (레드)",
    statBlueSide: "🔵 블루 진영",
    statRedSide: "🔴 레드 진영",
    statHexWord: "개",
    statHexInOneTurn: "개 (한 턴)",
    statPtsWord: "점",
    hlRiftConquerorTitle: "협곡의 정복자",
    hlRiftConquerorDesc: "37개 헥스를 모두 점령하여 총 {pts}점을 획득했습니다!",
    hlComboMasterTitle: "콤보 마스터",
    hlComboMasterDesc: "한 번의 결정적인 플레이로 {chain}개 헥스를 연속 점령했습니다!",
    hlPacePrecisionTitle: "속도와 정밀함",
    hlPacePrecisionDesc: "전체 챌린지를 {time} 만에 완주했습니다.",
    hlLolKnowledgeTitle: "깊이 있는 LoL 지식",
    hlLolKnowledgeDesc: "{count}명의 서로 다른 챔피언 조건 매칭을 성공적으로 활용했습니다.",
    hlSpeedDemonTitle: "스피드 데몬: {side}",
    hlSpeedDemonDesc: "{time2}보다 빠른 {time1} 총 생각 시간으로 턴을 신속하게 완료했습니다.",
    hlHexReclaimerTitle: "영토 탈환자: {side}",
    hlHexReclaimerDesc: "상대방으로부터 {retaken}개의 점령 타일을 다시 빼앗았습니다!",
    hlEvenTurfWarTitle: "치열한 쟁탈전",
    hlEvenTurfWarDesc: "양 플레이어 모두 각각 {retaken}개 헥스를 서로 탈환하며 치열한 접전을 펼쳤습니다!",
    hlChainMaestroTitle: "체인 마에스트로: {side}",
    hlChainMaestroDesc: "단 한 번의 수로 {chain}개 헥스를 단숨에 장악했습니다!",
    hlEqualPrecisionTitle: "동등한 기량",
    hlEqualPrecisionDesc: "두 플레이어 모두 최대 {chain}개 헥스 콤보를 달성했습니다!",
    hlRosterScholarTitle: "챔피언 석학: {side}",
    hlRosterScholarDesc: "{count}명의 다양한 챔피언을 기용하여 폭넓은 지식을 선보였습니다.",
    hlClockDisciplineTitle: "완벽한 시간 관리",
    hlClockDisciplineDesc: "경기 내내 양 플레이어 모두 단 한 번의 시간 초과도 없었습니다!",
    hlDisciplinedSummonerTitle: "노련한 소환사: {side}",
    hlDisciplinedSummonerDesc: "침착하게 턴 시간을 관리하여 더 적은 시간 초과를 기록했습니다.",

    // Post-Match / Endgame Modal & Best Champions Modal
    headerBtnMatchOptions: "매치 옵션",
    endgameVictory: "승리",
    endgameDefeat: "패배",
    endgameDraw: "무승부",
    endgameBlueSideWins: "블루 팀 승리",
    endgameRedSideWins: "레드 팀 승리",
    endgameChallengeCompleted: "도전 완료",
    endgameMatchCompleted: "경기 완료",
    endgameDuelFinished: "결투 종료",
    endgameRiftCleared: "협곡 정복 완료!",
    endgameChooseNextStep: "다음 작업을 선택하세요",
    endgameSoloSubtitle: "솔로 플레이 챌린지가 끝났습니다. 최종 점수와 분석을 확인하세요.",
    endgameSameScreenSubtitle: "동일 화면 매치가 종료되었습니다.",
    endgameHexesLabel: "헥스",
    endgameTotalSoloPoints: "총 솔로 점수",
    endgameHexesClaimed: "점령한 헥스",
    endgameBtnRematch: "재경기",
    endgameRematchSub: "현재 규칙으로 다시 플레이합니다 (양쪽 모두 수락 필요)",
    endgameRematchSubSolo: "새로운 보드에서 솔로 플레이를 다시 시작합니다",
    endgameRematchSubSameScreen: "현재 설정으로 한 경기 더 진행합니다",
    endgameRematchRequestedWait: "재경기를 요청했습니다! 상대방을 기다리는 중...",
    endgameRematchYouVoted: "재경기에 투표했습니다. 상대방을 기다리는 중... ({votes}/{needed})",
    endgameRematchOpponentWants: "상대방이 재경기를 원합니다! \"재경기\"를 눌러 시작하세요! ({votes}/{needed})",
    endgameBtnBestChamps: "최적 챔피언",
    endgameBestChampsSub: "현재 보드와 규칙에 가장 적합한 순위별 챔피언 목록",
    endgameBestChampsSubRules: "현재 보드에 가장 적합한 최적 챔피언 (헥스 연결: {chaining})",
    endgameBtnStatistics: "경기 통계",
    endgameStatisticsSub: "영토 장악, 챔피언 풀, 탈환 수 및 세부 전술 데이터",
    endgameBtnReview: "경기 복기",
    endgameReviewSub: "전체 맵과 타일, 점령된 영토를 자유롭게 둘러봅니다",
    endgameBtnShare: "결과 공유",
    endgameShareSub: "경기 결과 및 점수를 클립보드에 복사",
    endgameShareCopied: "결과가 클립보드에 복사되었습니다!",
    sharedResultModalBadge: "경기 결과",
    sharedResultModalTitle: "RIFT POSSESSION",
    sharedResultSoloTitle: "Solo-Bolo 챌린지",
    sharedResultDailyTitle: "일일 솔로 챌린지",
    sharedResultDuelTitle: "협곡 결투",
    sharedResultScoreLabel: "점수: {score}점",
    sharedResultCleared: "37개 헥스 클리어",
    sharedResultWinnerBlue: "블루 진영 승리",
    sharedResultWinnerRed: "레드 진영 승리",
    sharedResultDraw: "무승부",
    sharedResultPlayNow: "RIFT POSSESSION 플레이하기",
    endgameBtnMenu: "메뉴로 돌아가기",
    endgameMenuSub: "경기를 종료하고 게임 모드 선택 화면으로 이동합니다",
    footerFollowHeading: "더 많은 게임을 위해 팔로우하세요",
    footerPrivacy: "개인정보처리방침",
    footerContact: "문의하기",
    footerTerms: "이용약관",
    // Riot Games' mandatory legal wording is intentionally kept in English in every language
    footerRiotDisclaimer: "Rift Possession은 Riot Games의 \"Legal Jibber Jabber\" 정책에 따라 Riot Games가 소유한 에셋을 사용하여 제작되었습니다. Riot Games는 이 프로젝트를 보증하거나 후원하지 않습니다. Rift Possession은 Riot Games의 보증을 받지 않았으며, Riot Games 또는 Riot Games 자산의 제작이나 관리에 공식적으로 관여하는 그 누구의 견해나 의견도 반영하지 않습니다. Riot Games 및 모든 관련 자산은 Riot Games, Inc.의 상표 또는 등록 상표입니다.",
    footerLegal: "모든 로고와 브랜드는 해당 소유자의 자산이며 식별 목적으로만 사용됩니다",

    // Best Champions Modal
    bestChampsBadge: "전술 정보",
    bestChampsTitle: "최적 챔피언",
    bestChampsRulesNote: "현재 경기 보드 배치와 헥스 연결({chaining}) 규칙을 바탕으로 분석되었습니다.",
    bestChampsChainingOn: "활성화 (연속 전파)",
    bestChampsChainingOff: "비활성화 (인접 타일만)",
    bestChampsSearchPlaceholder: "챔피언 이름 검색...",
    bestChampsShowingCount: "전체 {total}명 중 {count}명 표시 중",
    bestChampsNoMatches: "일치하는 챔피언이 없습니다.",
    bestChampsMaxSingleMove: "단일 턴 최대",
    bestChampsHexSingle: "헥스",
    bestChampsHexPlural: "헥스",
    bestChampsBestPlacement: "최적 위치: {crit} | 보드 내 일치 타일: {count}개",
    bestChampsMatchesBoard: "보드 내 {count}개 타일과 일치",

    // Category Type Names
    cat_REGION: "지역",
    cat_ROLE: "역할군",
    cat_SKIN: "스킨 시리즈",
    cat_SPECIES: "종족",
    cat_MECH: "스킬 메커니즘",
    cat_RESOURCE: "자원",
    cat_RANGE: "사거리",
    cat_GENDER: "성별",
    cat_YEAR: "출시 연도",

    // Category Tags & UI
    skinTag: "스킨",
    selectedPrefix: "선택됨: ",
    selectedNone: "선택 안 됨",

    // Static page chrome, in-game HUD, status line, server-message mappings, share texts
    selectLanguage: "언어 선택",
    legalNavLabel: "법적 고지",
    docTitle: "Rift Possession - LoL 헥스 전략 게임",
    docDescription: "브라우저에서 즐기는 리그 오브 레전드 헥스 영역 전략 게임. 지역, 역할군, 스킨, 메커니즘에 맞는 챔피언을 고르세요.",
    roomWord: "방",
    turnWaitingMatch: "경기 대기 중...",
    sysWaitingOpponent: "상대방 접속을 기다리는 중...",
    opponentWantsRestartBadge: "상대가 재시작을 원합니다",
    headerBtnMenu: "메뉴",
    liveMatch: "실시간 경기",
    p1Title: "블루 진영",
    p2Title: "레드 진영",
    soloBoardProgress: "보드 진행도",
    soloPointsTitle: "솔로 점수",
    ptsLabel: "점",
    ptsValue: "{pts}점",
    champInputPlaceholder: "헥스를 점령할 챔피언 이름을 입력하세요...",
    claimBtn: "점령",
    reopenEndgameTitle: "경기 종료 메뉴 다시 열기",
    closeBtn: "닫기",
    lbToday: "오늘",
    lbModalDate: "{date} • 전 세계 상위 플레이어",
    lbLoading: "점수를 불러오는 중...",
    lbSummonerFallback: "소환사",
    lbScorePts: "{score}점",
    hostControlsTitle: "플레이어 1(방장)이 설정합니다",
    menuRestartSubLocal: "새 보드로 경기를 바로 다시 시작합니다",
    menuRestartSubVote: "현재 상대와 경기 재시작에 투표합니다",
    sysRestartingLocal: "새 보드로 경기를 다시 시작하는 중...",
    sysRestartVoted: "경기 재시작에 투표했습니다. 상대방을 기다리는 중...",
    matchmakingSearching: "같은 규칙의 상대를 찾는 중...",
    matchmakingCancelledMsg: "매칭이 취소되었습니다.",
    matchFoundMsg: "상대를 찾았습니다! 경기장에 접속하는 중...",
    sysDailyActive: "일일 솔로 챌린지 진행 중! 37개 헥스를 모두 점령하면 점수가 순위표에 등록됩니다.",
    sysSoloActive: "Solo-Bolo 진행 중! 다른 챔피언으로 헥스를 다시 점령해 콤보 점수를 얻으세요.",
    sysSameScreenActive: "동일 화면 모드 진행 중! 블루 진영과 레드 진영이 이 기기를 함께 사용합니다.",
    sysConnectedHost: "블루 진영(방장)으로 접속했습니다. 상대방을 기다리는 중...",
    sysConnectedGuest: "레드 진영(참가자)으로 접속했습니다. 상대방을 기다리는 중...",
    sysDailyStart: "일일 챌린지 진행 중! 37개 헥스를 모두 점령하세요! (제한 시간: {timer})",
    sysSoloStart: "Solo-Bolo: 37개 헥스를 모두 점령하세요! 재점령 시 콤보 점수! (시간: {timer})",
    sysMatchNotStarted: "경기가 아직 시작되지 않았습니다.",
    sysSpectatingViewOnly: "이 경기를 관전 중입니다 (관전 전용).",
    sysNotYourTurn: "당신의 차례가 아닙니다!",
    sysHexClaimed: "이미 점령된 헥스입니다!",
    sysMoveOk: "좋아요! {champ}: 헥스 {count}개 점령 (+{pts}점)!",
    comboGain: "+{pts}점 (헥스 {count}개)",
    comboPenalty: "-{pts}점 (실수 #{n})",
    sysPenalty: "{reason} (페널티: -{pts}점)",
    rejInvalidChampionSolo: "유효하지 않은 챔피언입니다! 다시 시도하세요.",
    rejInvalidChampionVersus: "유효하지 않은 챔피언입니다! 턴이 넘어갑니다.",
    rejAlreadyPlayed: "이 챔피언은 이미 이 헥스에서 사용했습니다! 다른 챔피언을 사용하세요.",
    rejLockedSolo: "이미 잠긴 챔피언입니다! 다른 챔피언을 시도하세요.",
    rejLockedVersus: "이미 잠긴 챔피언입니다! 턴이 넘어갑니다.",
    rejMismatchSolo: "조건이 맞지 않습니다! 다시 시도하세요.",
    rejMismatchVersus: "조건이 맞지 않습니다! 턴이 넘어갑니다.",
    srvTargetNotFound: "대상 헥스를 찾을 수 없습니다!",
    srvTargetNotNeutral: "대상은 주인이 없는 중립 헥스여야 합니다!",
    rejAlreadyPlayedNamed: "{champ}은(는) 이미 이 헥스에서 사용했습니다! 다른 챔피언을 사용하세요.",
    turnClaimed: "{champ}: 헥스 {count}개 점령!",
    turnClaimedOne: "{champ}: 헥스 1개 점령!",
    srvSoloTimeUp: "시간 종료! ({duration}) 최종 점수: {score}점!",
    durationMinSec: "{m}분 {s}초",
    durationMin: "{m}분",
    durationSec: "{s}초",
    turnTimerReset: "시간 초과! 턴이 초기화되었습니다.",
    turnTimedOut: "플레이어 {n}의 시간이 초과되었습니다! 턴이 넘어갑니다.",
    turnSameScreen: "{side} 차례 (플레이어 {n}에게 넘기세요)",
    turnYours: "내 차례 ({side})",
    turnOther: "{side} 차례",
    turnChallengeDone: "챌린지 완료!",
    sysSoloFinal: "37개 헥스를 모두 점령했습니다! 최종 점수: {score}점!",
    turnDraw: "경기 종료: 무승부!",
    turnBlueWins: "블루 진영 승리!",
    turnRedWins: "레드 진영 승리!",
    sysFinalScore: "최종 점수: 블루 진영 [{p1}] - 레드 진영 [{p2}]",
    srvSoloComplete: "축하합니다! 37개 헥스를 모두 점령했습니다! 최종 점수: {score}점!",
    srvDailyTimeUp: "시간 종료! (2분 30초) 최종 점수: {score}점!",
    sysReviewMode: "리뷰 모드: 보드와 점령 영역을 살펴보세요. 메뉴를 다시 열려면 오른쪽 위의 '매치 옵션' 버튼을 누르세요.",
    sysOpponentWantsRestart: "상대가 경기 재시작을 원합니다! 수락하려면 메뉴를 여세요.",
    sysRestartVoteRegistered: "재시작 투표가 등록되었습니다. 상대방을 기다리는 중... ({votes}/{needed})",
    sharedSubDaily: "오늘의 전 세계 챌린지 결과",
    sharedSubSolo: "싱글 플레이 최고 점수 도전",
    sharedSubDuel: "2인 경기 결과",
    sharedDuelDetails: "블루 진영: 헥스 {p1}개  vs  레드 진영: 헥스 {p2}개",
    sharedTagDaily: "일일 보드",
    sharedTagSolo: "SOLO-BOLO",
    sharedTagScore: "점수: {score}",
    sharedTagHexes: "헥스 37개",
    sharedTagBlue: "블루: 헥스 {p1}개",
    sharedTagRed: "레드: 헥스 {p2}개",
    shareTextSolo: "⚔️ RIFT POSSESSION ({mode})\n👑 점수: {score}점 | 헥스 37/37 점령 완료!\n🔗 결과 보기 & 플레이: {url}",
    shareTextDuel: "⚔️ RIFT POSSESSION 경기 결과\n🏆 결과: {outcome}\n🔵 블루 진영: 헥스 {p1}개 vs 🔴 레드 진영: 헥스 {p2}개\n🔗 결과 보기 & 대결: {url}",
    shareOutcomeDraw: "🤝 무승부",
    shareOutcomeBlue: "🔵 블루 진영 승리",
    shareOutcomeRed: "🔴 레드 진영 승리",
    shareInviteTitle: "Rift Possession에서 나와 대결해요!",
    shareInviteText: "방 코드로 내 Rift Possession 경기에 참가하세요: {code}",
    shareResultsTitle: "Rift Possession 결과",
    lockedTag: "잠김",
    endgameSoloSubtitleRank: "{sub} {rank}",
    timeMinSec: "{m}분 {s}초",
    timeSec: "{s}초",

    // Criteria Names (Values)
    crit: {
      // Regions
      "Ionia": "아이오니아",
      "Noxus": "녹서스",
      "Piltover": "필트오버",
      "Zaun": "자운",
      "Demacia": "데마시아",
      "Freljord": "프렐요드",
      "Shurima": "슈리마",
      "Shadow Isles": "그림자 제도",
      "Bilgewater": "빌지워터",
      "Bandle City": "밴들시티",
      "Targon": "타곤",
      "Void": "공허",
      "Ixtal": "이쉬탈",
      "Runeterra": "룬테라",

      // Roles
      "Fighter": "전사",
      "Mage": "마법사",
      "Tank": "탱커",
      "Marksman": "원거리 딜러",
      "Assassin": "암살자",
      "Support": "서포터",

      // Resources
      "Mana": "마나",
      "Manaless": "노 코스트",
      "Energy": "기력",

      // Range
      "Melee": "근거리",
      "Ranged": "원거리",

      // Gender
      "Male": "남성",
      "Female": "여성",
      "Indeterminate": "기타",

      // Species
      "Human": "인간",
      "Monster/Beast": "괴물 / 야수",
      "Aspect/Celestial": "성위 / 천상계",
      "Undead/Spirit": "언데드 / 영혼",
      "Yordle": "요들",
      "Vastaya": "바스타야",
      "Golem/Construct": "골렘 / 인공물",
      "Darkin": "다르킨",

      // Mechanics
      "Knockup": "에어본 / 넉백",
      "Stun": "기절",
      "Shield": "보호막",
      "Dash": "돌진",
      "Root": "속박",
      "True Damage": "고정 피해",
      "Stealth": "은신",
      "Global Ult": "글로벌 궁극기",
      "Fear": "공포",
      "Silence": "침묵",
      "Charm": "매혹",
      "Suppression": "제압",
      "Taunt": "도발",
      "Blind": "실명",
      "Revive": "부활",

      // Years
      "Released 2009-2013": "출시 2009-2013",
      "Released 2014-2018": "출시 2014-2018",
      "Released 2019-2023": "출시 2019-2023",
      "Released 2024+": "출시 2024+",

      // Skin Lines
      "Spirit Blossom": "영혼의 꽃",
      "PROJECT": "프로젝트",
      "High Noon": "하이 눈",
      "Star Guardian": "별 수호자",
      "Blood Moon": "핏빛달",
      "Pool Party": "수영장 파티",
      "Dark Star": "암흑의 별",
      "Coven": "악의 여단",
      "Battle Academia": "전투사관학교",
      "HEARTSTEEL": "HEARTSTEEL",
      "K/DA": "K/DA",
      "SKIN:True Damage": "True Damage",
      "Arcana": "아르카나",
      "Anima Squad": "동물특공대",
      "Empyrean": "창공",
      "Elderwood": "나무정령",
      "Winterblessed": "겨울의 축복",
      "Arcade": "아케이드",
      "Porcelain": "도자기",
      "Sentinel / Ruined": "빛의 감시자 / 몰락한 자",
      "Battlecast": "전투 기계",
      "Dragonslayer": "용 사냥꾼",
      "Fright Night": "공포의 밤",
      "Astronaut": "우주비행사",
      "Debonair": "연미복",
      "Cafe Cuties": "귀염둥이 카페",
      "Inkshadow": "먹그림자"
    }
  }
};

let currentLanguage = 'en';

// Room code of the friend lobby this client is in (set from the server's initSession; never generated here).
let activeFriendRoomCode = '';
// Same alphabet/length as the server's friend room codes.
const FRIEND_ROOM_CODE_RE = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/;

function tx(key) {
  const lang = currentLanguage || 'en';
  return (TRANSLATIONS[lang] && TRANSLATIONS[lang][key]) || (TRANSLATIONS['en'] && TRANSLATIONS['en'][key]) || '';
}

// --------------------------------------------------------------------------
// Dynamic (language-aware) texts.
// setText(el, key, params, prefix) renders tx(key) with {placeholders} and remembers key/params on the element,
// so setLanguage() can re-render it in the new language without any extra bookkeeping.
// Param values may be plain values, { t: 'key' } (translated at render time) or { secs: n } (timer length).
// Raw `el.innerText = ...` on tracked elements (see trackText) drops the remembered key.
// --------------------------------------------------------------------------
const nativeInnerText = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'innerText');

function resolveTextParam(v) {
  if (v && typeof v === 'object') {
    if (v.t) return v.p ? tf(v.t, v.p) : tx(v.t);
    if ('secs' in v) return v.secs === 0 ? tx('rulesTimerUnlimited') : `${v.secs}${tx('rulesSecondsSuffix')}`;
    if ('dur' in v) {
      const m = Math.floor(v.dur / 60);
      const s = v.dur % 60;
      if (m && s) return tf('durationMinSec', { m, s });
      return m ? tf('durationMin', { m }) : tf('durationSec', { s });
    }
  }
  return String(v);
}

function tf(key, params) {
  let s = tx(key);
  if (params) {
    Object.keys(params).forEach((k) => { s = s.split(`{${k}}`).join(resolveTextParam(params[k])); });
  }
  return s;
}

function renderDynamicText(el) {
  const key = el.dataset.i18nDyn;
  if (!key) return;
  let params;
  try { params = el.dataset.i18nParams ? JSON.parse(el.dataset.i18nParams) : null; } catch { params = null; }
  nativeInnerText.set.call(el, (el.dataset.i18nPrefix || '') + tf(key, params));
}

function clearDynamicText(el) {
  delete el.dataset.i18nDyn;
  delete el.dataset.i18nParams;
  delete el.dataset.i18nPrefix;
  el.removeAttribute('data-i18n');
}

function setText(el, key, params, prefix) {
  if (!el) return;
  el.removeAttribute('data-i18n');
  el.dataset.i18nDyn = key;
  if (params) el.dataset.i18nParams = JSON.stringify(params); else delete el.dataset.i18nParams;
  if (prefix) el.dataset.i18nPrefix = prefix; else delete el.dataset.i18nPrefix;
  renderDynamicText(el);
}

// A raw assignment to innerText on these elements means "not a translated key any more".
function trackText(el) {
  if (!el) return;
  Object.defineProperty(el, 'innerText', {
    configurable: true,
    get() { return nativeInnerText.get.call(this); },
    set(v) { clearDynamicText(this); nativeInnerText.set.call(this, v); }
  });
}

// Machine code (+ params) -> { key, params } for setText; null for unknown codes.
// Params may carry champion names (data): they only ever reach the DOM through innerText.
function serverCodeText(code, params, solo) {
  const p = params && typeof params === 'object' ? params : {};
  switch (code) {
    case 'NOT_YOUR_TURN': return { key: 'sysNotYourTurn' };
    case 'HEX_NOT_FOUND': return { key: 'srvTargetNotFound' };
    case 'HEX_NOT_NEUTRAL': return { key: 'srvTargetNotNeutral' };
    case 'INVALID_CHAMPION':
    case 'CHAMPION_LOCKED':
    case 'CRITERIA_MISMATCH':
      return { key: rejectionKey(code, solo) };
    case 'ALREADY_PLAYED_ON_HEX':
      return p.champName ? { key: 'rejAlreadyPlayedNamed', params: { champ: String(p.champName) } } : { key: 'rejAlreadyPlayed' };
    case 'MOVE_CLAIMED': {
      const count = Number(p.count) || 0;
      return { key: count === 1 ? 'turnClaimedOne' : 'turnClaimed', params: { champ: String(p.champName || ''), count } };
    }
    case 'TIMER_EXPIRED_RESET': return { key: 'turnTimerReset' };
    case 'TIMER_EXPIRED_PASS': return { key: 'turnTimedOut', params: { n: Number(p.playerNum) || 0 } };
    case 'SOLO_ALL_CAPTURED': return { key: 'srvSoloComplete', params: { score: Number(p.score) || 0 } };
    case 'SOLO_TIME_UP':
      return { key: 'srvSoloTimeUp', params: { score: Number(p.score) || 0, duration: { dur: Number(p.duration) || 0 } } };
    case 'MATCHMAKING_SEARCHING': return { key: 'matchmakingSearching' };
    default: return null;
  }
}

// Code first; the exact-English-string mapping is only the last fallback for payloads without a code.
function setCodedServerText(el, code, params, text, solo, prefix) {
  const hit = (code && serverCodeText(code, params, solo)) || localizeServerText(text);
  if (hit) setText(el, hit.key, hit.params, prefix);
  else if (el) el.innerText = (prefix || '') + String(text || '');
}

// Known English texts the server still sends WITHOUT a machine-readable code (see report). Matched here so the
// player sees the active language; unknown text is shown as received.
function localizeServerText(text) {
  if (typeof text !== 'string') return null;
  const exact = {
    'It is not your turn!': 'sysNotYourTurn',
    'Target hex not found!': 'srvTargetNotFound',
    'Target must be an unclaimed, neutral hex!': 'srvTargetNotNeutral',
    'Invalid champion! Try again.': 'rejInvalidChampionSolo',
    'Invalid champion! Turn passes.': 'rejInvalidChampionVersus',
    'Champion was already locked! Try another.': 'rejLockedSolo',
    'Champion was already locked! Turn passes.': 'rejLockedVersus',
    'Criteria mismatch! Try again.': 'rejMismatchSolo',
    'Criteria mismatch! Turn passes.': 'rejMismatchVersus',
    'Timer expired! Turn reset.': 'turnTimerReset',
    'Searching for an opponent with matching rules...': 'matchmakingSearching'
  };
  if (exact[text]) return { key: exact[text] };
  let m = /^(.+) was already played on this hex! Use another champion\.$/.exec(text);
  if (m) return { key: 'rejAlreadyPlayed' };
  m = /^(.+) claimed (\d+) hex\(es\)!$/.exec(text);
  if (m) return { key: 'turnClaimed', params: { champ: m[1], count: m[2] } };
  m = /^Player (\d+) ran out of time! Turn passed\.$/.exec(text);
  if (m) return { key: 'turnTimedOut', params: { n: m[1] } };
  m = /^CONGRATULATIONS! ALL 37 HEXES CAPTURED! FINAL SCORE: (\d+) POINTS!$/.exec(text);
  if (m) return { key: 'srvSoloComplete', params: { score: m[1] } };
  m = /^TIME'S UP! \(2m 30s\) FINAL SCORE: (\d+) POINTS!$/.exec(text);
  if (m) return { key: 'srvDailyTimeUp', params: { score: m[1] } };
  return null;
}

// Shows a server-sent text: localized when we recognise it, verbatim otherwise.
function setServerText(el, text, prefix) {
  const hit = localizeServerText(text);
  if (hit) setText(el, hit.key, hit.params, prefix);
  else if (el) el.innerText = (prefix || '') + String(text || '');
}

// Rejection reason by machine code (hexVibrate.code); `solo` picks "Try again." over "Turn passes.".
function rejectionKey(code, solo) {
  switch (code) {
    case 'INVALID_CHAMPION': return solo ? 'rejInvalidChampionSolo' : 'rejInvalidChampionVersus';
    case 'ALREADY_PLAYED_ON_HEX': return 'rejAlreadyPlayed';
    case 'CHAMPION_LOCKED': return solo ? 'rejLockedSolo' : 'rejLockedVersus';
    case 'CRITERIA_MISMATCH': return solo ? 'rejMismatchSolo' : 'rejMismatchVersus';
    default: return null;
  }
}

function getTranslatedCategory(cat) {
  const lang = currentLanguage || 'en';
  const key = `cat_${cat}`;
  return (TRANSLATIONS[lang] && TRANSLATIONS[lang][key]) || 
         (TRANSLATIONS['en'] && TRANSLATIONS['en'][key]) || cat;
}

// Category-aware lookup: a name can exist in two categories (e.g. 'True Damage' as MECH and SKIN).
// Category-qualified keys (CAT:Name) take precedence over the plain name key.
// Official localized criterion names (skin lines), served as a static file next to the client.
// Loaded once, non-blocking; until then (or on failure) TRANSLATIONS.*.crit is the fallback.
let officialCriterionNames = null;

function loadOfficialCriterionNames() {
  fetch('data/criterionNames.json', { cache: 'no-cache' })
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      if (!data || typeof data !== 'object') return;
      officialCriterionNames = data;
      setLanguage(currentLanguage || 'en');
    })
    .catch(() => {});
}

function getTranslatedCriterion(name, cat) {
  const lang = currentLanguage || 'en';
  if (cat === 'SKIN' && officialCriterionNames && officialCriterionNames.SKIN) {
    const entry = officialCriterionNames.SKIN[name];
    if (entry && typeof entry[lang] === 'string' && entry[lang]) return entry[lang];
  }
  const dicts = [TRANSLATIONS[lang] && TRANSLATIONS[lang].crit, TRANSLATIONS['en'] && TRANSLATIONS['en'].crit];
  for (const d of dicts) {
    if (!d) continue;
    if (cat && d[`${cat}:${name}`]) return d[`${cat}:${name}`];
    if (d[name]) return d[name];
  }
  return name;
}

// Best-champion rows only carry the criterion name; infer its category from the board when unambiguous.
function getBoardCategoryForName(name) {
  const cats = new Set();
  for (const tile of boardState) {
    if (tile.criteriaObj && tile.criteriaObj.name === name) cats.add(tile.criteriaObj.cat);
  }
  return cats.size === 1 ? [...cats][0] : undefined;
}

function updateSelectedDisplay() {
  if (!selectedDisplay) return;
  const lang = currentLanguage || 'en';
  const t = (k) => (TRANSLATIONS[lang] && TRANSLATIONS[lang][k]) || (TRANSLATIONS['en'] && TRANSLATIONS['en'][k]) || '';
  const prefix = t('selectedPrefix') || 'Selected: ';

  if (!selectedHexId) {
    selectedDisplay.innerHTML = `${prefix}<em>${t('selectedNone') || 'None'}</em>`;
    return;
  }

  const tile = boardState.find(t => t.id === selectedHexId);
  if (!tile || !tile.criteriaObj) {
    selectedDisplay.innerHTML = `${prefix}<em>${t('selectedNone') || 'None'}</em>`;
    return;
  }

  const catLabel = getTranslatedCategory(tile.criteriaObj.cat);
  const critLabel = getTranslatedCriterion(tile.criteriaObj.name, tile.criteriaObj.cat);
  selectedDisplay.innerHTML = `${prefix}<strong>[${catLabel}] ${critLabel}</strong>`;
}

// Applies data-i18n texts to a freshly built subtree (innerHTML templates).
function localizeTree(root) {
  if (!root) return;
  root.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = tx(el.getAttribute('data-i18n')); });
}

function setLanguage(lang) {
  if (!TRANSLATIONS[lang]) lang = 'en';
  currentLanguage = lang;

  try {
    localStorage.setItem('rift_lang', lang);
  } catch {
    // Ignore localStorage errors
  }

  const langSelect = document.getElementById('lang-select');
  if (langSelect && langSelect.value !== lang) {
    langSelect.value = lang;
  }

  // Apply translations to all DOM elements with data-i18n
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    if (TRANSLATIONS[lang] && TRANSLATIONS[lang][key] !== undefined) {
      el.textContent = TRANSLATIONS[lang][key];
    }
  });

  // Apply translations to placeholder / title / aria-label attributes
  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    const key = el.getAttribute('data-i18n-placeholder');
    if (TRANSLATIONS[lang] && TRANSLATIONS[lang][key] !== undefined) {
      el.placeholder = TRANSLATIONS[lang][key];
    }
  });
  [['data-i18n-title', 'title'], ['data-i18n-aria-label', 'aria-label']].forEach(([hook, attr]) => {
    document.querySelectorAll(`[${hook}]`).forEach(el => {
      const key = el.getAttribute(hook);
      if (TRANSLATIONS[lang] && TRANSLATIONS[lang][key] !== undefined) el.setAttribute(attr, TRANSLATIONS[lang][key]);
    });
  });

  // Page-level texts, then everything that was rendered through setText()
  document.documentElement.lang = lang;
  document.title = tx('docTitle');
  const metaDesc = document.querySelector('meta[name="description"]');
  if (metaDesc) metaDesc.setAttribute('content', tx('docDescription'));
  document.querySelectorAll('[data-i18n-dyn]').forEach(renderDynamicText);

  // Leaderboard rows carry translated fragments (nickname fallback, "pts"): redraw the cached data
  [leaderboardRowsList, modalLeaderboardRows].forEach((container) => {
    if (container && container.__rows) renderLeaderboardRows(container, container.__rows);
  });
  if (sharedResultTags && sharedResultTags.__tags) renderTagPills(sharedResultTags);
  renderOpponentAway();
  renderTimer();

  // Re-render board with updated categories if board exists
  if (boardState && boardState.length > 0) {
    renderBoard(boardState);
  }

  // Re-render selected hex criteria label in current language
  updateSelectedDisplay();

  // Re-render statistics modal in current language if currently open or cached
  if (statisticsModal && !statisticsModal.classList.contains('hidden')) {
    renderMatchStatistics();
  }

  // Re-render best champions modal in current language if currently open
  if (bestChampsModal && !bestChampsModal.classList.contains('hidden')) {
    renderBestChampionsList(bestChampsSearch ? bestChampsSearch.value : '');
  }

  // Endgame modal / rematch / status-line texts are setText() based and already refreshed above.

  // Options screen texts (mode title, start button, status line) are setText() based and already refreshed above.
}

let myPlayerNum = 0;
let currentPlayer = 1;
let selectedHexId = null;
let boardState = [];
let gameActive = false;

// Navigation Screens
const startScreen = document.getElementById('start-screen');
const optionsScreen = document.getElementById('options-screen');
const gameScreen = document.getElementById('game-screen');
const friendWaitingScreen = document.getElementById('friend-waiting-screen');

// Friend Mode Elements (Options & Lobby)
const tabCreateRoom = document.getElementById('tab-create-room');
const tabJoinRoom = document.getElementById('tab-join-room');
const panelCreateRoom = document.getElementById('panel-create-room');
const panelJoinRoom = document.getElementById('panel-join-room');
const generatedRoomCodeInput = document.getElementById('generated-room-code');
const waitingDisplayCode = document.getElementById('waiting-display-code');
const btnCopyRoomCode = document.getElementById('btn-copy-room-code');
const btnShareInviteLink = document.getElementById('btn-share-invite-link');
const shareCopyToast = document.getElementById('share-copy-toast');
const waitingRulesSummary = document.getElementById('waiting-rules-summary');
const waitingCancelBtn = document.getElementById('waiting-cancel-btn');
let friendActiveTab = 'create'; // 'create' or 'join'

// Mode Selection Buttons
const btnModeSameScreen = document.getElementById('btn-mode-same-screen');
const btnModeOnlineSummoners = document.getElementById('btn-mode-online-summoners');
const btnModeOnlineFriend = document.getElementById('btn-mode-online-friend');
const btnModeSolo = document.getElementById('btn-mode-solo');
const btnModeDailySolo = document.getElementById('btn-mode-daily-solo');

// Options Screen & Daily Leaderboard Elements
const optionsScreenLayout = document.getElementById('options-screen-layout');
const nicknameGroup = document.getElementById('nickname-group');
const playerNicknameInput = document.getElementById('player-nickname-input');
const dailyLeaderboardSidebar = document.getElementById('daily-leaderboard-sidebar');
const leaderboardRowsList = document.getElementById('leaderboard-rows-list');
const leaderboardCurrentDate = document.getElementById('leaderboard-current-date');

// Leaderboard Modal Elements
const leaderboardModal = document.getElementById('leaderboard-modal');
const modalLeaderboardRows = document.getElementById('modal-leaderboard-rows');
const modalLeaderboardDate = document.getElementById('modal-leaderboard-date');
const btnCloseLeaderboard = document.getElementById('btn-close-leaderboard');
const btnEndgameLeaderboard = document.getElementById('btn-endgame-leaderboard');

let isSpectatorMode = false;

// Options Screen Elements
const selectedModeBadge = document.getElementById('selected-mode-badge');
const selectedModeTitle = document.getElementById('selected-mode-title');
const selectedModeSubtitle = document.getElementById('selected-mode-subtitle');
const roomCodeGroup = document.getElementById('room-code-group');
const roomInput = document.getElementById('room-input');
const chainToggle = document.getElementById('chain-toggle');
const lockingToggle = document.getElementById('locking-toggle');
const timerSelect = document.getElementById('timer-select');
const optionsStatus = document.getElementById('options-status');
const optionsBackBtn = document.getElementById('options-back-btn');
const optionsStartBtn = document.getElementById('options-start-btn');
const btnLeaveGame = document.getElementById('btn-leave-game');

// Game Screen Elements
const activeRoomDisplay = document.getElementById('active-room-display');
const hexGrid = document.getElementById('hex-grid');
const selectedDisplay = document.getElementById('selected-criteria-display');
const champInput = document.getElementById('champ-input');
const submitBtn = document.getElementById('submit-btn');
const systemMsg = document.getElementById('system-msg');
const turnAnnounce = document.getElementById('turn-announcement');
const p1Score = document.getElementById('p1-score');
const p2Score = document.getElementById('p2-score');
const badgeP1 = document.getElementById('badge-p1');
const badgeP2 = document.getElementById('badge-p2');
const badgeSoloHexes = document.getElementById('badge-solo-hexes');
const badgeSoloPoints = document.getElementById('badge-solo-points');
const soloHexCount = document.getElementById('solo-hex-count');
const soloPoints = document.getElementById('solo-points');
const soloComboLbl = document.getElementById('solo-combo-lbl');
const timerProgress = document.getElementById('timer-progress');
const timerNumeric = document.getElementById('timer-numeric');
const connBanner = document.getElementById('conn-banner');
const sessionReplacedBanner = document.getElementById('session-replaced-banner');
const btnSessionReload = document.getElementById('btn-session-reload');
if (btnSessionReload) btnSessionReload.addEventListener('click', () => window.location.reload());
const autocompleteList = document.getElementById('autocomplete-list');

// End Game Modals and Reopen Controls
const btnReopenEndgame = document.getElementById('btn-reopen-endgame');
const endgameModal = document.getElementById('endgame-modal');
const endgameBadge = document.getElementById('endgame-badge');
const endgameTitle = document.getElementById('endgame-title');
const endgameSubtitle = document.getElementById('endgame-subtitle');
const endgameP1Score = document.getElementById('endgame-p1-score');
const endgameP2Score = document.getElementById('endgame-p2-score');
const endgameScoreSummary = document.getElementById('endgame-score-summary');
const endgameSoloSummary = document.getElementById('endgame-solo-summary');
const endgameSoloScore = document.getElementById('endgame-solo-score');
const endgameSoloHexes = document.getElementById('endgame-solo-hexes');
const rematchStatusBanner = document.getElementById('rematch-status-banner');
const rematchStatusText = document.getElementById('rematch-status-text');
const rematchSubLabel = document.getElementById('rematch-sub-label');
const bestChampsSubLabel = document.getElementById('best-champs-sub-label');
const btnEndgameRematch = document.getElementById('btn-endgame-rematch');
const btnEndgameBestChamps = document.getElementById('btn-endgame-best-champs');
const btnEndgameStatistics = document.getElementById('btn-endgame-statistics');
const btnEndgameReview = document.getElementById('btn-endgame-review');
const btnEndgameShare = document.getElementById('btn-endgame-share');
const endgameShareSub = document.getElementById('endgame-share-sub');
const btnEndgameMenu = document.getElementById('btn-endgame-menu');

// Best Champions Modal Elements
const bestChampsModal = document.getElementById('best-champs-modal');
const bestChampsRulesNote = document.getElementById('best-champs-rules-note');
const bestChampsSearch = document.getElementById('best-champs-search');
const bestChampsCount = document.getElementById('best-champs-count');
const bestChampsList = document.getElementById('best-champs-list');
const btnCloseBestChamps = document.getElementById('btn-close-best-champs');

// Statistics Modal Elements
const statisticsModal = document.getElementById('statistics-modal');
const statsOverviewGrid = document.getElementById('stats-overview-grid');
const statsChampsComparison = document.getElementById('stats-champs-comparison');
const statsHighlights = document.getElementById('stats-highlights');
const btnCloseStatistics = document.getElementById('btn-close-statistics');

// How to Play Modal Elements
const howToPlayModal = document.getElementById('how-to-play-modal');
const btnHowToPlay = document.getElementById('btn-how-to-play');
const btnCloseHowToPlay = document.getElementById('btn-close-how-to-play');
const chkDontShowAgain = document.getElementById('chk-dont-show-again');

// In-Game Pause / Menu Modal Elements
const gameMenuModal = document.getElementById('game-menu-modal');
const btnMenuResume = document.getElementById('btn-menu-resume');
const btnMenuRestart = document.getElementById('btn-menu-restart');
const btnMenuExit = document.getElementById('btn-menu-exit');
const menuRestartSub = document.getElementById('menu-restart-sub');
const menuRestartBadge = document.getElementById('menu-restart-badge');

// Shared Game Result Modal Elements
const sharedResultModal = document.getElementById('shared-result-modal');
const sharedResultBadge = document.getElementById('shared-result-badge');
const sharedResultTitle = document.getElementById('shared-result-title');
const sharedResultSubtitle = document.getElementById('shared-result-subtitle');
const sharedHeroIcon = document.getElementById('shared-hero-icon');
const sharedHeroHeadline = document.getElementById('shared-hero-headline');
const sharedHeroDetails = document.getElementById('shared-hero-details');
const sharedResultTags = document.getElementById('shared-result-tags');

// Elements whose text is written through setText(): a raw `.innerText =` on them must forget the stored key.
[
  shareCopyToast, waitingRulesSummary, leaderboardCurrentDate, modalLeaderboardDate,
  selectedModeBadge, selectedModeTitle, selectedModeSubtitle, optionsStatus, optionsStartBtn,
  systemMsg, turnAnnounce, soloComboLbl, endgameBadge, endgameTitle, endgameSubtitle,
  rematchStatusText, rematchSubLabel, bestChampsSubLabel, endgameShareSub, bestChampsRulesNote,
  menuRestartSub, sharedResultBadge, sharedResultTitle, sharedResultSubtitle, sharedHeroHeadline, sharedHeroDetails
].forEach(trackText);
const btnSharedPlayNow = document.getElementById('btn-shared-play-now');
const btnCloseSharedResult = document.getElementById('btn-close-shared-result');

let currentMode = 'same_screen'; // 'same_screen', 'online_summoners', 'online_friend', 'solo'
let championPool = [];
let usedChampions = [];
let currentSuggestions = [];
let activeSuggestionIndex = -1;

// Cached end game data
let lastGameOverData = null;
let lastOptimalChampions = [];

const HEX_RADIUS = 41;
function hexToPixel(q, r) {
  const x = HEX_RADIUS * Math.sqrt(3) * (q + r / 2);
  const y = HEX_RADIUS * (3 / 2) * r;
  return { x, y };
}

function createHexPoints(radius) {
  const points = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i - 30);
    points.push(`${radius * Math.cos(angle)},${radius * Math.sin(angle)}`);
  }
  return points.join(' ');
}

// Device detection & responsive styling helpers
function initDeviceOptimization() {
  const isTouch = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0) || window.matchMedia('(pointer: coarse)').matches;
  const isMobile = window.innerWidth <= 768 || isTouch;
  
  if (isMobile) {
    document.body.classList.add('device-mobile');
    document.body.classList.remove('device-pc');
  } else {
    document.body.classList.add('device-pc');
    document.body.classList.remove('device-mobile');
  }
}

window.addEventListener('resize', () => {
  initDeviceOptimization();
});
initDeviceOptimization();

// Handle Browser Back / Forward buttons (popstate)
window.addEventListener('popstate', () => {
  isPopStateNavigation = true;
  try {
    const pathname = window.location.pathname;
    const urlParams = new URLSearchParams(window.location.search);
    const modeParam = urlParams.get('mode');
    const roomParam = urlParams.get('room') || urlParams.get('code');

    if (pathname === '/game') {
      if (gameActive) {
        showScreen(gameScreen, { updateHistory: false });
      } else if (modeParam) {
        openOptionsMenu(modeParam);
      } else {
        showScreen(startScreen, { updateHistory: false });
      }
    } else if (pathname === '/room') {
      const hostedCode = (roomParam || '').trim().toUpperCase();
      if (hostedCode && hostedCode === activeFriendRoomCode && myPlayerNum === 1 && !gameActive) {
        // Host navigating back to their own waiting lobby.
        showFriendWaitingScreen(hostedCode);
      } else if (roomParam) {
        openFriendInviteJoin(roomParam);
      } else {
        openOptionsMenu('online_friend');
      }
    } else if (pathname === '/lobby') {
      const mode = modeParam || 'same_screen';
      openOptionsMenu(mode);
      if (mode === 'online_friend' && roomParam) {
        if (roomInput) roomInput.value = roomParam;
        updateFriendTabs('join');
      }
    } else {
      // Root '/' or others
      showScreen(startScreen, { updateHistory: false });
    }
  } finally {
    isPopStateNavigation = false;
  }
});

// ============================================================================
// Multi-Route URL Navigation & Device Optimization
// ============================================================================
const ROUTES = {
  START: '/',
  LOBBY: '/lobby',
  ROOM: '/room',
  GAME: '/game'
};

let isPopStateNavigation = false;

// Screen Navigation Helpers with URL sync
function showScreen(screenEl, options = {}) {
  const { updateHistory = true, replace = false, query = {} } = options;

  [startScreen, optionsScreen, gameScreen, friendWaitingScreen].forEach(s => {
    if (s) s.classList.add('hidden');
  });
  if (screenEl) screenEl.classList.remove('hidden');
  if (screenEl !== gameScreen) {
    stopTimerTicker(); // no clock running off the game screen
    clearOpponentAway();
  }

  if (updateHistory && !isPopStateNavigation) {
    let route = ROUTES.START;
    const params = new URLSearchParams();

    if (screenEl === optionsScreen) {
      route = ROUTES.LOBBY;
      if (currentMode) params.set('mode', currentMode);
      if (currentMode === 'online_friend' && roomInput && roomInput.value.trim()) {
        params.set('room', roomInput.value.trim().toUpperCase());
      }
    } else if (screenEl === friendWaitingScreen) {
      route = ROUTES.ROOM;
      const code = ((waitingDisplayCode && waitingDisplayCode.innerText) || activeFriendRoomCode || '').trim();
      if (FRIEND_ROOM_CODE_RE.test(code)) params.set('code', code);
    } else if (screenEl === gameScreen) {
      route = ROUTES.GAME;
      if (currentMode) params.set('mode', currentMode);
      if (activeFriendRoomCode) params.set('room', activeFriendRoomCode);
    }

    // Merge any explicit extra queries
    for (const [k, v] of Object.entries(query)) {
      if (v !== undefined && v !== null && v !== '') {
        params.set(k, v);
      }
    }

    const queryString = params.toString() ? `?${params.toString()}` : '';
    const newUrl = `${route}${queryString}`;

    if (window.location.pathname + window.location.search !== newUrl) {
      if (replace) {
        history.replaceState({ screenId: screenEl ? screenEl.id : 'start-screen', mode: currentMode }, '', newUrl);
      } else {
        history.pushState({ screenId: screenEl ? screenEl.id : 'start-screen', mode: currentMode }, '', newUrl);
      }
    }
  }
}

function updateFriendTabs(tab) {
  friendActiveTab = tab;

  if (tab === 'create') {
    if (tabCreateRoom) tabCreateRoom.classList.add('active');
    if (tabJoinRoom) tabJoinRoom.classList.remove('active');
    if (panelCreateRoom) panelCreateRoom.classList.remove('hidden');
    if (panelJoinRoom) panelJoinRoom.classList.add('hidden');
    setText(optionsStartBtn, 'btnCreateFriendLobby');
  } else {
    if (tabCreateRoom) tabCreateRoom.classList.remove('active');
    if (tabJoinRoom) tabJoinRoom.classList.add('active');
    if (panelCreateRoom) panelCreateRoom.classList.add('hidden');
    if (panelJoinRoom) panelJoinRoom.classList.remove('hidden');
    setText(optionsStartBtn, 'btnJoinFriendGame');
    if (roomInput) setTimeout(() => roomInput.focus(), 80);
  }
  setMatchRulesHidden(tab !== 'create');
}

// The joiner never sets rules (the host's apply), so the rules block is hidden on the JOIN tab.
function setMatchRulesHidden(hide) {
  ['match-rules-header', 'match-rules-toggles'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.classList.toggle('hidden', hide);
  });
  const hint = document.getElementById('join-rules-hint');
  if (hint) hint.classList.toggle('hidden', !hide);
}

// setText() params for the "Rules: Chaining ON · Locking ON · Timer 30s" line (re-rendered on language change).
function rulesSummaryParams(chainingEnabled, championLocking, roundDuration) {
  return {
    chain: { t: chainingEnabled ? 'rulesOn' : 'rulesOff' },
    lock: { t: championLocking ? 'rulesOn' : 'rulesOff' },
    timer: { secs: Number(roundDuration) || 0 }
  };
}

if (tabCreateRoom) {
  tabCreateRoom.addEventListener('click', () => updateFriendTabs('create'));
}
if (tabJoinRoom) {
  tabJoinRoom.addEventListener('click', () => updateFriendTabs('join'));
}

// Invite link (/room?code=XXXXXX) lands here: open the friend lobby on the JOIN tab with the code prefilled.
function openFriendInviteJoin(rawCode) {
  const cleanCode = String(rawCode || '').trim().toUpperCase().slice(0, 8);
  friendActiveTab = 'join';
  openOptionsMenu('online_friend');
  if (roomInput) roomInput.value = cleanCode;
  updateFriendTabs('join');
  if (optionsStatus && cleanCode) {
    setText(optionsStatus, 'friendInvitedToRoom', { code: cleanCode });
    optionsStatus.style.color = '#38bdf8';
  }
}

function openOptionsMenu(mode) {
  currentMode = mode;
  myPlayerNum = 0; // Reset player role so previous guest/P2 status does not lock options
  optionsStatus.innerText = '';
  optionsStartBtn.disabled = false;
  setMatchRulesHidden(false); // only the friend JOIN tab hides the rules (updateFriendTabs re-applies it)

  // Re-enable options controls and remove readonly state
  chainToggle.disabled = false;
  lockingToggle.disabled = false;
  timerSelect.disabled = false;
  document.querySelectorAll('.toggle-card').forEach(card => {
    card.classList.remove('readonly');
    card.removeAttribute('title');
    card.removeAttribute('data-i18n-title');
  });

  // Default visibility resets
  if (nicknameGroup) nicknameGroup.classList.add('hidden');
  if (dailyLeaderboardSidebar) dailyLeaderboardSidebar.classList.add('hidden');
  if (optionsScreenLayout) optionsScreenLayout.classList.remove('with-sidebar');

  if (mode === 'same_screen') {
    setText(selectedModeBadge, 'badgeLocalPlay');
    setText(selectedModeTitle, 'modeSameScreenTitle');
    setText(selectedModeSubtitle, 'modeSameScreenDesc');
    if (roomCodeGroup) {
      roomCodeGroup.classList.add('hidden');
      roomCodeGroup.style.display = 'none';
    }
    setText(optionsStartBtn, 'btnStartSameScreen');
  } else if (mode === 'online_summoners') {
    setText(selectedModeBadge, 'badgeMatchmaking');
    setText(selectedModeTitle, 'modeOnlineSummonersTitle');
    setText(selectedModeSubtitle, 'modeOnlineSummonersSub');
    if (roomCodeGroup) {
      roomCodeGroup.classList.add('hidden');
      roomCodeGroup.style.display = 'none';
    }
    setText(optionsStartBtn, 'btnFindOpponent');
  } else if (mode === 'online_friend') {
    setText(selectedModeBadge, 'badgePrivateDuel');
    setText(selectedModeTitle, 'modeOnlineFriendTitle');
    setText(selectedModeSubtitle, 'modeOnlineFriendSub');
    if (roomCodeGroup) {
      roomCodeGroup.classList.remove('hidden');
      roomCodeGroup.style.display = 'block';
    }
    // The server generates the room code on createRoom; nothing to show until then.
    if (generatedRoomCodeInput) {
      generatedRoomCodeInput.value = '';
    }
    updateFriendTabs(friendActiveTab);
  } else if (mode === 'solo') {
    setText(selectedModeBadge, 'badgeSoloChallenge');
    setText(selectedModeTitle, 'modeSoloTitle');
    setText(selectedModeSubtitle, 'modeSoloSub');
    if (roomCodeGroup) {
      roomCodeGroup.classList.add('hidden');
      roomCodeGroup.style.display = 'none';
    }
    setText(optionsStartBtn, 'btnStartSoloBolo');
  } else if (mode === 'daily_solo') {
    setText(selectedModeBadge, 'badgeDailyChallenge');
    setText(selectedModeTitle, 'modeDailySoloTitle');
    setText(selectedModeSubtitle, 'modeDailySoloSub');
    if (roomCodeGroup) {
      roomCodeGroup.classList.add('hidden');
      roomCodeGroup.style.display = 'none';
    }
    if (nicknameGroup) {
      nicknameGroup.classList.remove('hidden');
      try {
        const savedNick = playerState.nickname || localStorage.getItem('rift_summoner_nickname');
        if (savedNick && playerNicknameInput) playerNicknameInput.value = savedNick;
      } catch { /* ignore */ }
    }
    if (dailyLeaderboardSidebar) {
      dailyLeaderboardSidebar.classList.remove('hidden');
      loadAndRenderLeaderboard(leaderboardRowsList);
    }
    if (optionsScreenLayout) {
      optionsScreenLayout.classList.add('with-sidebar');
    }

    // Fixed rules for Daily Solo Challenge:
    // 2m 30s match timer, Champion Locking ON, Hex Chaining ON
    chainToggle.checked = true;
    lockingToggle.checked = true;
    chainToggle.disabled = true;
    lockingToggle.disabled = true;
    timerSelect.disabled = true;

    // Check if daily timer select option exists, if not add it
    let dailyOption = timerSelect.querySelector('option[value="150"]');
    if (!dailyOption) {
      dailyOption = document.createElement('option');
      dailyOption.value = "150";
      dailyOption.setAttribute('data-i18n', 'timer2m30s');
      dailyOption.textContent = tx('timer2m30s');
      timerSelect.appendChild(dailyOption);
    }
    timerSelect.value = "150";

    document.querySelectorAll('.toggle-card').forEach(card => {
      card.classList.add('readonly');
      card.setAttribute('data-i18n-title', 'dailySoloRulesFixed');
      card.setAttribute('title', tx('dailySoloRulesFixed'));
    });

    // The server decides whether today's run was already used (not localStorage).
    setText(optionsStartBtn, 'btnStartDailySolo');
    setText(optionsStatus, 'dailyOnceWarning', null, '⏳ ');
    optionsStatus.style.color = "#94a3b8";
    refreshDailyPlayedState();
  }

  showScreen(optionsScreen);
}

// Mode Selection Button Handlers
if (btnModeSameScreen) {
  btnModeSameScreen.addEventListener('click', () => openOptionsMenu('same_screen'));
}
if (btnModeOnlineSummoners) {
  btnModeOnlineSummoners.addEventListener('click', () => openOptionsMenu('online_summoners'));
}
if (btnModeOnlineFriend) {
  btnModeOnlineFriend.addEventListener('click', () => openOptionsMenu('online_friend'));
}
if (btnModeSolo) {
  btnModeSolo.addEventListener('click', () => openOptionsMenu('solo'));
}
if (btnModeDailySolo) {
  btnModeDailySolo.addEventListener('click', () => openOptionsMenu('daily_solo'));
}

if (optionsBackBtn) {
  optionsBackBtn.addEventListener('click', () => {
    socket.emit('cancelMatchmaking');
    showScreen(startScreen);
  });
}

if (btnLeaveGame) {
  btnLeaveGame.addEventListener('click', () => {
    openGameMenuModal();
  });
}

function openGameMenuModal() {
  if (gameMenuModal) {
    // Daily Challenge cannot be restarted (server rejects it with DAILY_NO_REMATCH).
    if (btnMenuRestart) btnMenuRestart.classList.toggle('hidden', currentMode === 'daily_solo');
    if (menuRestartSub) {
      if (currentMode === 'solo' || currentMode === 'same_screen') {
        setText(menuRestartSub, 'menuRestartSubLocal');
      } else {
        setText(menuRestartSub, 'menuRestartSubVote');
      }
    }
    gameMenuModal.classList.remove('hidden');
  }
}

function closeGameMenuModal() {
  if (gameMenuModal) {
    gameMenuModal.classList.add('hidden');
  }
}

// 1. Return to the Game
if (btnMenuResume) {
  btnMenuResume.addEventListener('click', () => {
    closeGameMenuModal();
  });
}

// 2. Restart Match
if (btnMenuRestart) {
  btnMenuRestart.addEventListener('click', () => {
    closeGameMenuModal();
    if (currentMode === 'solo' || currentMode === 'same_screen') {
      setText(systemMsg, 'sysRestartingLocal');
    } else {
      setText(systemMsg, 'sysRestartVoted');
    }
    socket.emit('requestRematch');
  });
}

// 3. Return to the Menu
if (btnMenuExit) {
  btnMenuExit.addEventListener('click', () => {
    // Leaving a running 2-player online match is an immediate forfeit (server-side): ask first.
    const onlineDuel = currentMode === 'friend' || currentMode === 'online_friend' || currentMode === 'online_summoners';
    if (onlineDuel && gameActive && !sessionEnded && !isSpectatorMode && !window.confirm(tx('leaveForfeitConfirm'))) {
      return;
    }
    closeGameMenuModal();
    leftSession = true;
    socket.emit('leaveGame');
    gameActive = false;
    activeFriendRoomCode = '';

    // Reset modals
    if (endgameModal) endgameModal.classList.add('hidden');
    if (bestChampsModal) bestChampsModal.classList.add('hidden');
    if (statisticsModal) statisticsModal.classList.add('hidden');
    if (btnReopenEndgame) btnReopenEndgame.classList.add('hidden');

    // Reset scoreboard displays
    if (p1Score) p1Score.innerText = '0';
    if (p2Score) p2Score.innerText = '0';
    if (soloHexCount) soloHexCount.innerText = '0/37';
    if (soloPoints) soloPoints.innerText = '0';
    if (soloComboLbl) setText(soloComboLbl, 'ptsLabel');

    // Reset UI state
    if (activeRoomDisplay) activeRoomDisplay.innerText = '----';
    champInput.value = '';
    champInput.disabled = true;
    if (submitBtn) submitBtn.disabled = true;
    selectedHexId = null;
    turnAnnounce.innerText = '';
    systemMsg.innerText = '';

    // Reset options screen for next use
    if (optionsStartBtn) optionsStartBtn.disabled = false;
    if (optionsStatus) { optionsStatus.innerText = ''; optionsStatus.style.color = ''; }

    showScreen(startScreen);
  });
}

// Close when clicking modal backdrop
if (gameMenuModal) {
  gameMenuModal.addEventListener('click', (e) => {
    if (e.target === gameMenuModal) {
      closeGameMenuModal();
    }
  });
}

async function handleStartGameFromOptions() {
  const settings = {
    chainingEnabled: chainToggle.checked,
    championLocking: lockingToggle.checked,
    roundDuration: parseInt(timerSelect.value, 10)
  };

  if (currentMode === 'online_summoners') {
    setText(optionsStatus, 'matchmakingSearching');
    optionsStatus.style.color = "#38bdf8";
    optionsStartBtn.disabled = true;
    emitStart('findMatch', { settings });
    return;
  }

  if (currentMode === 'online_friend') {
    if (friendActiveTab === 'create') {
      // The server generates the room code; it arrives in `initSession.roomCode`.
      setText(optionsStatus, 'friendCreatingRoom');
      optionsStatus.style.color = "#38bdf8";
      optionsStartBtn.disabled = true;
      emitStart('createRoom', { settings });
      return;
    }

    const code = roomInput.value.trim().toUpperCase();
    if (!FRIEND_ROOM_CODE_RE.test(code)) {
      setText(optionsStatus, 'roomCodeInvalid');
      optionsStatus.style.color = "#ef4444";
      roomInput.focus();
      return;
    }

    setText(optionsStatus, 'friendJoiningRoom', { code });
    optionsStatus.style.color = "#38bdf8";
    optionsStartBtn.disabled = true;

    // Settings are ignored by the server on join (the host's rules apply).
    emitStart('joinRoom', {
      roomCode: code,
      settings,
      mode: 'friend'
    });
    return;
  }

  // Server generates the room code for same_screen / solo / daily_solo (read from initSession).
  if (currentMode === 'same_screen') {
    optionsStartBtn.disabled = true;
    emitStart('joinRoom', {
      settings,
      mode: 'same_screen'
    });
    return;
  }

  if (currentMode === 'solo') {
    optionsStartBtn.disabled = true;
    emitStart('joinRoom', {
      settings,
      mode: 'solo'
    });
    return;
  }

  if (currentMode === 'daily_solo') {
    optionsStartBtn.disabled = true;
    const nick = playerNicknameInput ? playerNicknameInput.value.trim() : '';
    if (nick && nick !== playerState.nickname) {
      const ok = await updatePlayerNickname(nick);
      if (!ok) {
        optionsStartBtn.disabled = false;
        return;
      }
    }

    emitStart('joinRoom', {
      settings: {
        chainingEnabled: true,
        championLocking: true,
        roundDuration: 150
      },
      mode: 'daily_solo'
    });
    return;
  }
}

// Daily Leaderboard Fetch & Render
async function fetchDailyLeaderboard(dateStr = '') {
  try {
    const query = dateStr ? `?date=${encodeURIComponent(dateStr)}` : '';
    // The token lets the server flag the caller's own row (`isMe`).
    const res = await fetch(window.RiftServer.url(`/api/leaderboard/daily${query}`), { headers: authHeaders() });
    if (res.ok) {
      const data = await res.json();
      return data;
    }
  } catch (err) {
    console.error('Failed to fetch daily leaderboard:', err);
  }
  return { date: '', leaderboard: [] };
}

async function loadAndRenderLeaderboard(targetContainer) {
  if (!targetContainer) return;
  targetContainer.innerHTML = '<div class="leaderboard-empty" data-i18n="lbLoading"></div>';
  localizeTree(targetContainer);
  const data = await fetchDailyLeaderboard();
  renderLeaderboardRows(targetContainer, data.leaderboard || []);
  if (leaderboardCurrentDate) {
    if (data.date) leaderboardCurrentDate.innerText = data.date; else setText(leaderboardCurrentDate, 'lbToday');
  }
  if (modalLeaderboardDate) {
    setText(modalLeaderboardDate, 'lbModalDate', { date: data.date ? data.date : { t: 'lbToday' } });
  }
}

function formatLeaderboardTime(seconds) {
  if (!seconds || seconds <= 0) return '--:--';
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

function renderLeaderboardRows(container, rows) {
  if (!container) return;
  if (!rows || rows.length === 0) {
    container.__rows = [];
    container.innerHTML = '<div class="leaderboard-empty" data-i18n="leaderboardEmpty"></div>';
    localizeTree(container);
    return;
  }

  container.__rows = rows;
  const summonerFallback = escapeHtml(tx('lbSummonerFallback'));
  container.innerHTML = rows.map((entry, idx) => {
    const rank = Number(entry.rank) || idx + 1;
    const isMine = entry.isMe === true; // set by the server for the authenticated caller
    let rankBadge = `${rank}`;
    if (rank === 1) rankBadge = '🥇 1';
    else if (rank === 2) rankBadge = '🥈 2';
    else if (rank === 3) rankBadge = '🥉 3';

    return `
      <div class="leaderboard-row rank-${rank}${isMine ? ' is-me' : ''}">
        <span class="col-rank">${rankBadge}</span>
        <span class="col-summoner" title="${entry.nickname ? escapeHtml(entry.nickname) : summonerFallback}">${entry.nickname ? escapeHtml(entry.nickname) : summonerFallback}</span>
        <span class="col-score">${escapeHtml(tf('lbScorePts', { score: Number(entry.score) || 0 }))}</span>
        <span class="col-time">${formatLeaderboardTime(Number(entry.timeSeconds) || 0)}</span>
      </div>
    `;
  }).join('');
}

function openLeaderboardModal() {
  if (leaderboardModal) {
    leaderboardModal.classList.remove('hidden');
    loadAndRenderLeaderboard(modalLeaderboardRows);
  }
}

function closeLeaderboardModal() {
  if (leaderboardModal) {
    leaderboardModal.classList.add('hidden');
  }
}

if (btnCloseLeaderboard) {
  btnCloseLeaderboard.addEventListener('click', closeLeaderboardModal);
}
if (leaderboardModal) {
  leaderboardModal.addEventListener('click', (e) => {
    if (e.target === leaderboardModal) closeLeaderboardModal();
  });
}
if (btnEndgameLeaderboard) {
  btnEndgameLeaderboard.addEventListener('click', openLeaderboardModal);
}

// Intermediate Friend Waiting Room / Lobby Handlers
function showFriendWaitingScreen(roomCode, settings) {
  // Set the code first so the /room?code= URL pushed by showScreen carries the real code.
  if (waitingDisplayCode) {
    waitingDisplayCode.innerText = roomCode;
  }
  showScreen(friendWaitingScreen);
  if (waitingRulesSummary && settings) {
    setText(waitingRulesSummary, 'rulesSummary', rulesSummaryParams(settings.chainingEnabled, settings.championLocking, settings.roundDuration));
  }
  if (shareCopyToast) {
    shareCopyToast.classList.add('hidden');
  }
}

function getDirectJoinUrl(roomCode) {
  const origin = window.location.origin;
  return `${origin}/room?code=${encodeURIComponent(roomCode)}`;
}

// Server-issued code shown on the waiting screen (empty until initSession delivers it).
function getWaitingRoomCode() {
  const shown = ((waitingDisplayCode && waitingDisplayCode.innerText) || '').trim();
  if (FRIEND_ROOM_CODE_RE.test(shown)) return shown;
  return FRIEND_ROOM_CODE_RE.test(activeFriendRoomCode) ? activeFriendRoomCode : '';
}

if (btnCopyRoomCode) {
  btnCopyRoomCode.addEventListener('click', () => {
    const code = getWaitingRoomCode();
    if (code) {
      navigator.clipboard.writeText(code).then(() => {
        if (shareCopyToast) {
          setText(shareCopyToast, 'codeCopiedToast');
          shareCopyToast.classList.remove('hidden');
          setTimeout(() => shareCopyToast.classList.add('hidden'), 2500);
        }
      });
    }
  });
}

if (btnShareInviteLink) {
  btnShareInviteLink.addEventListener('click', () => {
    const code = getWaitingRoomCode();
    if (!code) return;
    const directUrl = getDirectJoinUrl(code);

    if (navigator.share) {
      navigator.share({
        title: tx('shareInviteTitle'),
        text: tf('shareInviteText', { code }),
        url: directUrl
      }).catch(() => {
        // Fallback to clipboard if share cancelled/unsupported
        copyInviteLinkToClipboard(directUrl);
      });
    } else {
      copyInviteLinkToClipboard(directUrl);
    }
  });
}

function copyInviteLinkToClipboard(directUrl) {
  navigator.clipboard.writeText(directUrl).then(() => {
    if (shareCopyToast) {
      setText(shareCopyToast, 'inviteLinkCopiedToast');
      shareCopyToast.classList.remove('hidden');
      setTimeout(() => shareCopyToast.classList.add('hidden'), 3000);
    }
  });
}

if (waitingCancelBtn) {
  waitingCancelBtn.addEventListener('click', () => {
    leftSession = true;
    socket.emit('leaveGame');
    activeFriendRoomCode = '';
    if (optionsStartBtn) optionsStartBtn.disabled = false;
    showScreen(startScreen);
  });
}

if (optionsStartBtn) {
  optionsStartBtn.addEventListener('click', handleStartGameFromOptions);
}

if (roomInput) {
  roomInput.addEventListener('input', () => {
    roomInput.value = roomInput.value.toUpperCase();
  });
  roomInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') handleStartGameFromOptions();
  });
}

function applyControlPermissions() {
  const isP2 = (myPlayerNum === 2 && currentMode !== 'same_screen');
  chainToggle.disabled = isP2;
  lockingToggle.disabled = isP2;
  timerSelect.disabled = isP2;

  document.querySelectorAll('.toggle-card').forEach(card => {
    if (isP2) {
      card.classList.add('readonly');
      card.setAttribute('data-i18n-title', 'hostControlsTitle');
      card.setAttribute('title', tx('hostControlsTitle'));
    } else {
      card.classList.remove('readonly');
      card.removeAttribute('title');
      card.removeAttribute('data-i18n-title');
    }
  });
}

function showGameScreen(roomCode, mode) {
  showScreen(gameScreen);
  if (activeRoomDisplay && roomCode) {
    activeRoomDisplay.innerText = roomCode.toUpperCase();
  }

  // Adjust scoreboards for Solo-Bolo vs 2-Player modes
  if (mode === 'solo' || mode === 'daily_solo') {
    if (badgeP1) badgeP1.classList.add('hidden');
    if (badgeP2) badgeP2.classList.add('hidden');
    if (badgeSoloHexes) badgeSoloHexes.classList.remove('hidden');
    if (badgeSoloPoints) badgeSoloPoints.classList.remove('hidden');
  } else {
    if (badgeP1) badgeP1.classList.remove('hidden');
    if (badgeP2) badgeP2.classList.remove('hidden');
    if (badgeSoloHexes) badgeSoloHexes.classList.add('hidden');
    if (badgeSoloPoints) badgeSoloPoints.classList.add('hidden');
  }
}

// Socket Matchmaking & Session Handlers
socket.on('matchmakingQueued', ({ message, code }) => {
  if (message || code) setCodedServerText(optionsStatus, code, null, message); else setText(optionsStatus, 'matchmakingSearching');
  optionsStatus.style.color = '#38bdf8';
});

socket.on('matchmakingCancelled', () => {
  setText(optionsStatus, 'matchmakingCancelledMsg');
  optionsStatus.style.color = '#94a3b8';
  optionsStartBtn.disabled = false;
});

socket.on('matchFound', () => {
  setText(optionsStatus, 'matchFoundMsg');
  optionsStatus.style.color = '#4ade80';
});

socket.on('settingsUpdated', ({ chainingEnabled, championLocking, roundDuration, message }) => {
  chainToggle.checked = chainingEnabled;
  lockingToggle.checked = championLocking;
  timerSelect.value = roundDuration;
  if (message) {
    setServerText(systemMsg, message);
  } else if (gameActive) {
    setText(systemMsg, 'rulesSummary', rulesSummaryParams(chainingEnabled, championLocking, roundDuration));
  }
});

socket.on('initSession', (data) => {
  if (sessionReplaced) return;
  handleInitSession(data);
  applyTimerState(data);
});

// Shared by `initSession` and `resumeSession`: (re)builds the screen from a server session snapshot.
function handleInitSession(data) {
  gameActive = false; // `gameStart` (or a resumed running game) turns it on
  sessionEnded = false;
  leftSession = false;
  opponentGone = false;
  clearOpponentAway();
  lastGameOverData = null;
  lastRematchStatus = null;
  myPlayerNum = data.playerNum;
  isSpectatorMode = Boolean(data.isSpectator);
  currentPlayer = data.currentPlayer;
  boardState = data.board;
  chainToggle.checked = data.chainingEnabled;
  lockingToggle.checked = data.championLocking;
  timerSelect.value = data.roundDuration;
  championPool = data.championPool || [];
  usedChampions = data.usedChampions || [];
  if (data.mode) currentMode = data.mode;
  // Reset all scoreboard values for fresh session
  if (p1Score) p1Score.innerText = '0';
  if (p2Score) p2Score.innerText = '0';
  if (soloHexCount) soloHexCount.innerText = '0/37';
  if (soloPoints) soloPoints.innerText = '0';
  if (soloComboLbl) setText(soloComboLbl, 'ptsLabel');

  // Reset champion input and selection state
  champInput.value = '';
  champInput.disabled = true;
  if (submitBtn) submitBtn.disabled = true;
  selectedHexId = null;
  updateSelectedDisplay();
  hideSuggestions();

  // Hide end game modals and reset rematch button
  if (endgameModal) endgameModal.classList.add('hidden');
  if (bestChampsModal) bestChampsModal.classList.add('hidden');
  if (statisticsModal) statisticsModal.classList.add('hidden');
  if (gameMenuModal) gameMenuModal.classList.add('hidden');
  if (menuRestartBadge) menuRestartBadge.classList.add('hidden');
  if (btnReopenEndgame) btnReopenEndgame.classList.add('hidden');
  if (rematchStatusBanner) rematchStatusBanner.classList.add('hidden');
  if (btnEndgameRematch) {
    btnEndgameRematch.disabled = false;
    if (rematchSubLabel) setText(rematchSubLabel, 'endgameRematchSub');
  }

  applyControlPermissions();

  const code = data.roomCode || (data.mode ? data.mode.toUpperCase() : 'GAME');

  // If this is Online with a Friend and Player 2 has NOT joined yet (game not started), only show waiting screen to Host (Player 1)
  const isFriendMode = currentMode === 'friend' || currentMode === 'online_friend';
  activeFriendRoomCode = isFriendMode ? code : '';
  if (isFriendMode && myPlayerNum === 1 && !data.gameStarted) {
    showFriendWaitingScreen(code, {
      chainingEnabled: data.chainingEnabled,
      championLocking: data.championLocking,
      roundDuration: data.roundDuration
    });
    return;
  }

  showGameScreen(code, currentMode);

  if (isSpectatorMode) {
    setText(systemMsg, 'spectatorStatus', null, '👁️ ');
  } else if (currentMode === 'daily_solo') {
    setText(systemMsg, 'sysDailyActive');
  } else if (currentMode === 'solo') {
    setText(systemMsg, 'sysSoloActive');
  } else if (currentMode === 'same_screen') {
    setText(systemMsg, 'sysSameScreenActive');
  } else {
    setText(systemMsg, myPlayerNum === 1 ? 'sysConnectedHost' : 'sysConnectedGuest');
  }
  renderBoard(boardState);
}

socket.on('gameStart', (data) => {
  if (sessionReplaced) return;
  const { currentPlayer: starter, chainingEnabled, championLocking, roundDuration, mode } = data;
  gameActive = true;
  sessionEnded = false;
  leftSession = false;
  opponentGone = false;
  currentPlayer = starter;
  if (mode) currentMode = mode;

  // Ensure friend waiting screen is hidden and game screen is shown
  const activeCode = (activeRoomDisplay && activeRoomDisplay.innerText !== '----') ? activeRoomDisplay.innerText : activeFriendRoomCode;
  showGameScreen(activeCode, currentMode);
  renderBoard(boardState);

  chainToggle.checked = chainingEnabled;
  lockingToggle.checked = championLocking;
  timerSelect.value = roundDuration;

  applyControlPermissions();
  updateTurnDisplay();
  
  const timerParam = { secs: Number(roundDuration) || 0 };
  if (isSpectatorMode) {
    setText(systemMsg, 'spectatorStatus', null, '👁️ ');
  } else if (currentMode === 'daily_solo') {
    setText(systemMsg, 'sysDailyStart', { timer: timerParam });
  } else if (currentMode === 'solo') {
    setText(systemMsg, 'sysSoloStart', { timer: timerParam });
  } else {
    setText(systemMsg, 'rulesSummary', rulesSummaryParams(chainingEnabled, championLocking, roundDuration));
  }
  applyTimerState(data);
});

// ==========================================================================
// SECTION: Turn timer (server-driven; the client only counts down/up locally)
// The server sends absolute epoch-ms values (`turnEndsAt`, `turnStartedAt`) plus `serverNow`;
// `serverClockOffset` maps Date.now() onto the server clock, so a throttled background tab self-corrects.
// ==========================================================================
let leftSession = false; // user pressed leave/exit: later `gameOver` for that session is ignored until a new session starts
let sessionEnded = false; // gameOver seen for the current session: the clock is frozen
let sessionReplaced = false; // the same player opened the game in another tab
let opponentGone = false; // opponent permanently left / forfeited (rematch is impossible)
let timerState = null; // last timing payload { turnEndsAt, turnStartedAt, totalDuration, paused, remainingMs, serverNow }
let serverClockOffset = 0; // serverNow - Date.now()
let timerTickHandle = null;
let opponentAway = null; // { playerNum, deadline } while the opponent's connection is down

// TIMER-PURE-BEGIN (pure helpers; no DOM, exercised by a scratch test)
// Returns what the clock should show at `serverNowMs` (server clock).
function computeTimerView(ts, serverNowMs) {
  if (!ts) return { kind: 'idle', paused: false, remainingMs: 0, elapsedMs: 0, totalMs: 0 };
  const totalMs = (Number(ts.totalDuration) || 0) * 1000;
  const paused = Boolean(ts.paused);
  if (totalMs === 0) {
    // Unlimited: count up from the turn start; a paused clock stays at the value it had when it stopped.
    let elapsed = 0;
    if (ts.turnStartedAt != null) {
      const ref = paused && ts.serverNow != null ? ts.serverNow : serverNowMs;
      elapsed = Math.max(0, ref - ts.turnStartedAt);
    }
    return { kind: 'unlimited', paused, remainingMs: null, elapsedMs: elapsed, totalMs: 0 };
  }
  let remaining;
  if (paused) remaining = ts.remainingMs != null ? ts.remainingMs : totalMs;
  else if (ts.turnEndsAt != null) remaining = ts.turnEndsAt - serverNowMs;
  else remaining = totalMs; // not started yet
  remaining = Math.min(Math.max(remaining, 0), totalMs);
  return { kind: 'countdown', paused, remainingMs: remaining, elapsedMs: totalMs - remaining, totalMs };
}

function formatClock(totalSeconds) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

// Text / bar width / danger flag for a view (same thresholds as before: red at <= 10 s, m:ss above 60 s).
function describeTimerView(view) {
  if (view.kind === 'unlimited') {
    return { text: formatClock(Math.floor(view.elapsedMs / 1000)), widthPct: 100, danger: false };
  }
  const secs = Math.ceil(view.remainingMs / 1000);
  const text = view.totalMs / 1000 > 60 ? formatClock(secs) : tf('timeSec', { s: secs });
  return {
    text,
    widthPct: view.totalMs > 0 ? (view.remainingMs / view.totalMs) * 100 : 0,
    danger: secs <= 10 && !view.paused
  };
}
// TIMER-PURE-END

function renderTimer() {
  if (!timerState || !timerProgress) return;
  const view = computeTimerView(timerState, Date.now() + serverClockOffset);
  const d = describeTimerView(view);
  const unlimited = view.kind === 'unlimited';
  timerProgress.classList.toggle('unlimited', unlimited);
  timerProgress.style.width = unlimited ? '' : `${d.widthPct}%`;
  if (!timerNumeric) return;
  timerNumeric.classList.toggle('unlimited', unlimited);
  timerNumeric.classList.toggle('danger', d.danger);
  timerNumeric.classList.toggle('paused', view.paused);
  timerNumeric.innerText = view.paused ? `⏸ ${d.text}` : d.text;
  if (view.paused) timerNumeric.setAttribute('title', tx('timerPaused'));
  else timerNumeric.removeAttribute('title');
}

function renderOpponentAway() {
  if (!connBanner) return;
  if (!opponentAway || isSpectatorMode) {
    connBanner.classList.add('hidden');
    return;
  }
  const left = opponentAway.deadline
    ? Math.max(0, Math.ceil((opponentAway.deadline - (Date.now() + serverClockOffset)) / 1000))
    : 0;
  connBanner.textContent = tf('opponentDisconnectedCountdown', { seconds: left });
  connBanner.classList.remove('hidden');
}

function tickTimer() {
  if (!gameScreen || gameScreen.classList.contains('hidden') || sessionReplaced) {
    stopTimerTicker();
    return;
  }
  if (!sessionEnded) renderTimer();
  renderOpponentAway();
}

function startTimerTicker() {
  if (timerTickHandle || sessionEnded || sessionReplaced) return;
  if (!gameScreen || gameScreen.classList.contains('hidden') || document.hidden) return;
  timerTickHandle = setInterval(tickTimer, 250);
}

function stopTimerTicker() {
  if (timerTickHandle) clearInterval(timerTickHandle);
  timerTickHandle = null;
}

// Idempotent: `gameStart`/`turnPass`/`initSession`/`resumeSession`/`turnTimer` all carry the same fields.
function applyTimerState(data) {
  if (!data || sessionEnded) return;
  if (data.serverNow != null) serverClockOffset = data.serverNow - Date.now();
  timerState = {
    turnEndsAt: data.turnEndsAt != null ? data.turnEndsAt : null,
    turnStartedAt: data.turnStartedAt != null ? data.turnStartedAt : null,
    totalDuration: Number(data.totalDuration) || 0,
    paused: Boolean(data.paused),
    remainingMs: data.remainingMs != null ? data.remainingMs : null,
    serverNow: data.serverNow != null ? data.serverNow : null
  };
  renderTimer();
  startTimerTicker();
}

function setOpponentAway(info) {
  opponentAway = info;
  renderOpponentAway();
  if (info) startTimerTicker();
}

function clearOpponentAway() {
  opponentAway = null;
  if (connBanner) connBanner.classList.add('hidden');
}

// A background tab throttles timers: re-sync immediately on return, and stop ticking while hidden.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    stopTimerTicker();
  } else if (timerState || opponentAway) {
    tickTimer();
    startTimerTicker();
  }
});

socket.on('turnTimer', (data) => {
  if (sessionReplaced || sessionEnded) return;
  if (data.currentPlayer != null && data.currentPlayer !== currentPlayer) {
    currentPlayer = data.currentPlayer;
    updateTurnDisplay();
  }
  applyTimerState(data);
});

socket.on('opponentConnectionChanged', ({ playerNum, connected, reconnectDeadline }) => {
  if (sessionReplaced || sessionEnded || playerNum === myPlayerNum) return;
  if (connected) {
    if (opponentAway) setText(systemMsg, 'opponentReconnected');
    clearOpponentAway();
  } else {
    setOpponentAway({ playerNum, deadline: reconnectDeadline || null });
  }
});

// ==========================================================================
// SECTION: Session resume (reconnect / page refresh) and tab replacement
// ==========================================================================
socket.on('resumeSession', (data) => {
  if (sessionReplaced) return;
  if (howToPlayModal) howToPlayModal.classList.add('hidden');
  if (data.serverNow != null) serverClockOffset = data.serverNow - Date.now();

  // Per-hex claim history (drives the blue-tone tiers in solo modes) in case the board copy lacks it.
  (data.board || []).forEach((tile) => {
    const claimed = data.claimedChampions && data.claimedChampions[tile.id];
    if (claimed && !(tile.claimedChampions && tile.claimedChampions.length)) tile.claimedChampions = claimed.slice();
  });

  handleInitSession(data);
  if (!data.gameStarted && !data.ended) {
    applyTimerState(data); // friend host still waiting: idle clock, waiting screen already shown
    return;
  }

  const isSolo = data.mode === 'solo' || data.mode === 'daily_solo';
  currentPlayer = data.currentPlayer;
  usedChampions = data.usedChampions || [];
  if (isSolo) {
    const stats = data.soloStats || {};
    if (soloPoints) soloPoints.innerText = stats.totalPoints !== undefined ? stats.totalPoints : (data.soloPoints || 0);
    if (soloHexCount) soloHexCount.innerText = `${stats.uniqueClaimedCount || 0}/${(data.board || []).length || 37}`;
  } else {
    if (p1Score) p1Score.innerText = data.p1Score || 0;
    if (p2Score) p2Score.innerText = data.p2Score || 0;
  }
  updateTurnDisplay();

  if (data.ended) {
    if (data.gameOver) {
      handleGameOver(Object.assign({ mode: data.mode, chainingEnabled: data.chainingEnabled }, data.gameOver), { immediate: true });
    } else {
      // No stored result payload: show the server's scores only and keep MENU available (the client never decides a winner).
      sessionEnded = true;
      setText(turnAnnounce, 'endgameMatchCompleted');
      if (isSolo) setText(systemMsg, 'ptsValue', { pts: data.soloPoints || 0 });
      else setText(systemMsg, 'sysFinalScore', { p1: data.p1Score || 0, p2: data.p2Score || 0 });
    }
    if (Array.isArray(data.rematchVotes) && data.rematchVotes.length > 0) {
      const single = ['same_screen', 'solo', 'daily_solo'].includes(data.mode);
      const needed = Number.isFinite(data.rematchNeeded) ? data.rematchNeeded : (single ? 1 : 2);
      updateRematchUI({ votedPlayerNums: data.rematchVotes, needed });
    }
    return;
  }

  gameActive = true;
  setText(systemMsg, 'sessionResumed');
  applyTimerState(data);
  if (data.opponentConnected === false) {
    setOpponentAway({ playerNum: myPlayerNum === 1 ? 2 : 1, deadline: data.opponentReconnectDeadline || null });
  }
});

// Same player opened the game elsewhere: this tab is dead until reloaded. Everything is disabled via CSS.
function handleSessionReplaced() {
  sessionReplaced = true;
  gameActive = false;
  stopTimerTicker();
  clearOpponentAway();
  [endgameModal, bestChampsModal, statisticsModal, gameMenuModal].forEach((m) => { if (m) m.classList.add('hidden'); });
  champInput.value = '';
  champInput.disabled = true;
  if (submitBtn) submitBtn.disabled = true;
  if (optionsStartBtn) optionsStartBtn.disabled = true;
  document.body.classList.add('session-replaced');
  if (sessionReplacedBanner) sessionReplacedBanner.classList.remove('hidden');
  showScreen(startScreen);
}
// ==========================================================================

// 3. Board Rendering
function renderBoard(board) {
  hexGrid.innerHTML = '';
  const pointsStr = createHexPoints(HEX_RADIUS - 2);

  board.forEach(tile => {
    const { x, y } = hexToPixel(tile.q, tile.r);

    let soloTierClass = '';
    if ((currentMode === 'solo' || currentMode === 'daily_solo') && tile.owner === 1 && tile.claimedChampions && tile.claimedChampions.length > 0) {
      const tier = Math.min(Math.max(tile.claimedChampions.length, 1), 5);
      soloTierClass = ` solo-tier-${tier}`;
    }

    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.setAttribute('class', `hex-tile owner-${tile.owner}${soloTierClass}`);
    g.setAttribute('id', tile.id);
    g.setAttribute('transform', `translate(${x}, ${y})`);

    const inner = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    inner.setAttribute('class', 'hex-inner');

    const poly = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
    poly.setAttribute('class', 'hex-polygon');
    poly.setAttribute('points', pointsStr);

    inner.appendChild(poly);

    const cat = tile.criteriaObj.cat;
    const name = tile.criteriaObj.name;
    const translatedName = getTranslatedCriterion(name, cat);
    const lang = currentLanguage || 'en';
    const t = (k) => (TRANSLATIONS[lang] && TRANSLATIONS[lang][k]) || (TRANSLATIONS['en'] && TRANSLATIONS['en'][k]) || '';

    // Helper to generate SVG icon elements
    function createIconElement(type, size = 26) {
      const iconGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      iconGroup.setAttribute('class', 'hex-icon-group');

      if (type === 'mana') {
        const img = document.createElementNS('http://www.w3.org/2000/svg', 'image');
        img.setAttribute('href', 'assets/icons/mana.png');
        img.setAttribute('x', -size / 2);
        img.setAttribute('y', -size / 2);
        img.setAttribute('width', size);
        img.setAttribute('height', size);
        img.setAttribute('class', 'hex-icon-img hex-icon-screen');
        iconGroup.appendChild(img);
      } else if (type === 'manaless') {
        const img = document.createElementNS('http://www.w3.org/2000/svg', 'image');
        img.setAttribute('href', 'assets/icons/mana.png');
        img.setAttribute('x', -size / 2);
        img.setAttribute('y', -size / 2);
        img.setAttribute('width', size);
        img.setAttribute('height', size);
        img.setAttribute('class', 'hex-icon-img hex-icon-screen manaless-dim');
        iconGroup.appendChild(img);

        // Red cross-out line indicating absence of mana
        const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        line.setAttribute('x1', -size / 2 + 1);
        line.setAttribute('y1', size / 2 - 1);
        line.setAttribute('x2', size / 2 - 1);
        line.setAttribute('y2', -size / 2 + 1);
        line.setAttribute('stroke', '#ef4444');
        line.setAttribute('stroke-width', '2.8');
        line.setAttribute('stroke-linecap', 'round');
        iconGroup.appendChild(line);
      } else if (type === 'energy') {
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', 'M2 -13 L-7 0 L-1 0 L-4 13 L8 -1 L1 -1 Z');
        path.setAttribute('fill', '#facc15');
        path.setAttribute('stroke', '#ca8a04');
        path.setAttribute('stroke-width', '1');
        iconGroup.appendChild(path);
      } else if (type.startsWith('role-')) {
        const img = document.createElementNS('http://www.w3.org/2000/svg', 'image');
        img.setAttribute('href', `assets/icons/${type}.png`);
        img.setAttribute('x', -size / 2);
        img.setAttribute('y', -size / 2);
        img.setAttribute('width', size);
        img.setAttribute('height', size);
        img.setAttribute('class', 'hex-icon-img');
        iconGroup.appendChild(img);
      } else if (type === 'gender-male') {
        const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        circle.setAttribute('cx', -2);
        circle.setAttribute('cy', 3);
        circle.setAttribute('r', 6);
        circle.setAttribute('fill', 'none');
        circle.setAttribute('stroke', '#60a5fa');
        circle.setAttribute('stroke-width', '2');
        const arrow = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        arrow.setAttribute('d', 'M2 -1 L9 -8 M4 -8 L9 -8 L9 -3');
        arrow.setAttribute('fill', 'none');
        arrow.setAttribute('stroke', '#60a5fa');
        arrow.setAttribute('stroke-width', '2');
        arrow.setAttribute('stroke-linecap', 'round');
        arrow.setAttribute('stroke-linejoin', 'round');
        iconGroup.appendChild(circle);
        iconGroup.appendChild(arrow);
      } else if (type === 'gender-female') {
        const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        circle.setAttribute('cx', 0);
        circle.setAttribute('cy', -4);
        circle.setAttribute('r', 6);
        circle.setAttribute('fill', 'none');
        circle.setAttribute('stroke', '#f472b6');
        circle.setAttribute('stroke-width', '2');
        const cross = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        cross.setAttribute('d', 'M0 2 L0 10 M-4 6 L4 6');
        cross.setAttribute('fill', 'none');
        cross.setAttribute('stroke', '#f472b6');
        cross.setAttribute('stroke-width', '2');
        cross.setAttribute('stroke-linecap', 'round');
        iconGroup.appendChild(circle);
        iconGroup.appendChild(cross);
      } else if (type === 'gender-indeterminate') {
        const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        circle.setAttribute('cx', 0);
        circle.setAttribute('cy', 0);
        circle.setAttribute('r', 7);
        circle.setAttribute('fill', 'none');
        circle.setAttribute('stroke', '#cbd5e1');
        circle.setAttribute('stroke-width', '2');
        const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        dot.setAttribute('cx', 0);
        dot.setAttribute('cy', 0);
        dot.setAttribute('r', 2.5);
        dot.setAttribute('fill', '#cbd5e1');
        iconGroup.appendChild(circle);
        iconGroup.appendChild(dot);
      } else if (type === 'range-melee') {
        // Crossed swords icon for melee
        const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        path.setAttribute('d', 'M-9 -9 L9 9 M9 -9 L-9 9 M-9 -5 L-5 -9 M9 -5 L5 -9 M-9 5 L-5 9 M9 5 L5 9');
        path.setAttribute('stroke', '#cbd5e1');
        path.setAttribute('stroke-width', '2.2');
        path.setAttribute('stroke-linecap', 'round');
        iconGroup.appendChild(path);
      } else if (type === 'range-ranged') {
        // Bow and arrow icon for ranged
        const bow = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        bow.setAttribute('d', 'M-7 -8 Q-1 0 -7 8 M-7 -8 L-7 8');
        bow.setAttribute('fill', 'none');
        bow.setAttribute('stroke', '#38bdf8');
        bow.setAttribute('stroke-width', '1.8');
        const arrow = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        arrow.setAttribute('d', 'M-8 0 L7 0 M3 -4 L7 0 L3 4');
        arrow.setAttribute('fill', 'none');
        arrow.setAttribute('stroke', '#38bdf8');
        arrow.setAttribute('stroke-width', '2');
        arrow.setAttribute('stroke-linecap', 'round');
        arrow.setAttribute('stroke-linejoin', 'round');
        iconGroup.appendChild(bow);
        iconGroup.appendChild(arrow);
      } else if (type === 'skin-sparkle') {
        // Sparkle / Star icon for Skin Sets
        const star = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        star.setAttribute('d', 'M0 -9 L2.5 -2.5 L9 0 L2.5 2.5 L0 9 L-2.5 2.5 L-9 0 L-2.5 -2.5 Z');
        star.setAttribute('fill', '#f472b6');
        star.setAttribute('stroke', '#fda4af');
        star.setAttribute('stroke-width', '1');
        const spark1 = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        spark1.setAttribute('cx', '7');
        spark1.setAttribute('cy', '-6');
        spark1.setAttribute('r', '1.4');
        spark1.setAttribute('fill', '#fef08a');
        const spark2 = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        spark2.setAttribute('cx', '-7');
        spark2.setAttribute('cy', '6');
        spark2.setAttribute('r', '1.4');
        spark2.setAttribute('fill', '#fef08a');
        iconGroup.appendChild(star);
        iconGroup.appendChild(spark1);
        iconGroup.appendChild(spark2);
      } else {
        // Generic game-asset image icon (species-*, custom mech-*, skin-* use SVG, legacy use PNG)
        const isSvg = type.startsWith('species-') || 
                      type.startsWith('skin-') || 
                      ['mech-true-damage', 'mech-fear', 'mech-silence', 'mech-charm', 'mech-taunt', 'mech-suppression', 'mech-blind', 'mech-revive', 'mech-global-ult', 'mech-stealth'].includes(type);
        const folder = type.startsWith('skin-') ? 'skins' : 'icons';
        const ext = isSvg ? 'svg' : 'png';
        const img = document.createElementNS('http://www.w3.org/2000/svg', 'image');
        img.setAttribute('href', `assets/${folder}/${type}.${ext}`);
        img.setAttribute('x', -size / 2);
        img.setAttribute('y', -size / 2);
        img.setAttribute('width', size);
        img.setAttribute('height', size);
        img.setAttribute('class', 'hex-icon-img');
        iconGroup.appendChild(img);
      }

      return iconGroup;
    }

    if (cat === 'REGION') {
      const regionSlug = name.toLowerCase().replace(/\s+/g, '-');
      const img = document.createElementNS('http://www.w3.org/2000/svg', 'image');
      img.setAttribute('class', 'hex-region-crest');
      img.setAttribute('href', `assets/regions/${regionSlug}.png`);
      img.setAttribute('x', -14);
      img.setAttribute('y', -24);
      img.setAttribute('width', 28);
      img.setAttribute('height', 28);
      inner.appendChild(img);

      const textName = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      textName.setAttribute('class', 'hex-text-name hex-region-name');
      textName.setAttribute('y', 14);
      if (translatedName.length > 9) {
        textName.style.fontSize = '8.5px';
      }
      textName.textContent = translatedName;
      inner.appendChild(textName);
    } else if (cat === 'YEAR') {
      const parts = translatedName.split(' ');
      const textLine1 = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      textLine1.setAttribute('class', 'hex-text-year-line1');
      textLine1.setAttribute('y', -4);
      textLine1.textContent = parts[0] || translatedName;

      const textLine2 = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      textLine2.setAttribute('class', 'hex-text-year-line2');
      textLine2.setAttribute('y', 12);
      textLine2.textContent = parts.slice(1).join(' ');

      inner.appendChild(textLine1);
      inner.appendChild(textLine2);
    } else if (cat === 'RESOURCE') {
      let iconType = 'mana';
      if (name === 'Manaless') iconType = 'manaless';
      else if (name === 'Energy') iconType = 'energy';

      const iconEl = createIconElement(iconType, 26);
      iconEl.setAttribute('transform', 'translate(0, -11)');
      inner.appendChild(iconEl);

      const textName = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      textName.setAttribute('class', 'hex-text-name hex-text-sub');
      textName.setAttribute('y', 15);
      if (translatedName.length > 10) {
        textName.style.fontSize = '8.5px';
      }
      textName.textContent = translatedName;
      inner.appendChild(textName);
    } else if (cat === 'GENDER') {
      let iconType = 'gender-indeterminate';
      if (name === 'Male') iconType = 'gender-male';
      else if (name === 'Female') iconType = 'gender-female';

      const iconEl = createIconElement(iconType, 24);
      iconEl.setAttribute('transform', 'translate(0, -11)');
      inner.appendChild(iconEl);

      const textName = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      textName.setAttribute('class', 'hex-text-name hex-text-sub');
      textName.setAttribute('y', 15);
      textName.textContent = translatedName;
      inner.appendChild(textName);
    } else if (cat === 'ROLE') {
      const roleSlug = name.toLowerCase();
      const iconEl = createIconElement(`role-${roleSlug}`, 26);
      iconEl.setAttribute('transform', 'translate(0, -11)');
      inner.appendChild(iconEl);

      const textName = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      textName.setAttribute('class', 'hex-text-name hex-text-sub');
      textName.setAttribute('y', 15);
      if (translatedName.length > 9) {
        textName.style.fontSize = '8.5px';
      }
      textName.textContent = translatedName;
      inner.appendChild(textName);
    } else if (cat === 'RANGE') {
      const rangeType = name === 'Melee' ? 'range-melee' : 'range-ranged';
      const iconEl = createIconElement(rangeType, 24);
      iconEl.setAttribute('transform', 'translate(0, -11)');
      inner.appendChild(iconEl);

      const textName = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      textName.setAttribute('class', 'hex-text-name hex-text-sub');
      textName.setAttribute('y', 15);
      if (translatedName.length > 9) {
        textName.style.fontSize = '8.5px';
      }
      textName.textContent = translatedName;
      inner.appendChild(textName);
    } else if (cat === 'MECH') {
      const mechSlugMap = {
        'Knockup': 'mech-knockup',
        'Stun': 'mech-stun',
        'Shield': 'mech-shield',
        'Dash': 'mech-dash',
        'Root': 'mech-root',
        'True Damage': 'mech-true-damage',
        'Stealth': 'mech-stealth',
        'Global Ult': 'mech-global-ult',
        'Fear': 'mech-fear',
        'Silence': 'mech-silence',
        'Charm': 'mech-charm',
        'Taunt': 'mech-taunt',
        'Suppression': 'mech-suppression',
        'Blind': 'mech-blind',
        'Revive': 'mech-revive'
      };
      const iconType = mechSlugMap[name] || 'mech-knockup';
      const longMech = translatedName.length > 12 && translatedName.includes(' / ');
      const iconEl = createIconElement(iconType, longMech ? 20 : 24);
      iconEl.setAttribute('transform', longMech ? 'translate(0, -15)' : 'translate(0, -11)');
      inner.appendChild(iconEl);

      if (longMech) {
        // Long "A / B" labels (e.g. Knockup / Knockback) wrap onto two lines.
        const [first, second] = translatedName.split(' / ');
        [[first + ' /', 7], [second, 16]].forEach(([line, y]) => {
          const lineEl = document.createElementNS('http://www.w3.org/2000/svg', 'text');
          lineEl.setAttribute('class', 'hex-text-name hex-text-sub');
          lineEl.setAttribute('y', y);
          lineEl.style.fontSize = line.length > 12 ? '7px' : '8px';
          lineEl.textContent = line;
          inner.appendChild(lineEl);
        });
      } else {
        const textName = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        textName.setAttribute('class', 'hex-text-name hex-text-sub');
        textName.setAttribute('y', 15);
        if (translatedName.length > 10) {
          textName.style.fontSize = '8px';
        } else if (translatedName.length > 7) {
          textName.style.fontSize = '8.5px';
        }
        textName.textContent = translatedName;
        inner.appendChild(textName);
      }
    } else if (cat === 'SPECIES') {
      const speciesIconMap = {
        'Human':           'species-human',
        'Monster/Beast':   'species-beast',
        'Aspect/Celestial':'species-celestial',
        'Undead/Spirit':   'species-undead',
        'Yordle':          'species-yordle',
        'Vastaya':         'species-vastaya',
        'Golem/Construct': 'species-golem',
        'Darkin':          'species-darkin'
      };
      const iconType = speciesIconMap[name] || 'species-human';
      const iconEl = createIconElement(iconType, 26);
      iconEl.setAttribute('transform', 'translate(0, -11)');
      inner.appendChild(iconEl);

      const textName = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      textName.setAttribute('class', 'hex-text-name hex-text-sub');
      textName.setAttribute('y', 15);
      if (translatedName.length > 12) {
        textName.style.fontSize = '7.5px';
      } else if (translatedName.length > 8) {
        textName.style.fontSize = '8.5px';
      }
      textName.textContent = translatedName;
      inner.appendChild(textName);
    } else if (cat === 'SKIN') {
      let slugName = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      if (slugName === 'k-da') slugName = 'kda';
      const skinSlug = 'skin-' + slugName;
      // Long localized names ("A / B" or many characters) wrap onto two lines.
      let skinLines = null;
      if (translatedName.length > 10) {
        if (translatedName.includes(' / ')) {
          const [a, b] = translatedName.split(' / ');
          skinLines = [a + ' /', b];
        } else if (translatedName.length > 14 && translatedName.includes(' ')) {
          const mid = translatedName.length / 2;
          let cut = -1;
          for (let i = 0; i < translatedName.length; i++) {
            if (translatedName[i] === ' ' && (cut < 0 || Math.abs(i - mid) < Math.abs(cut - mid))) cut = i;
          }
          skinLines = [translatedName.slice(0, cut), translatedName.slice(cut + 1)];
        }
      }

      const iconEl = createIconElement(skinSlug, skinLines ? 20 : 25);
      iconEl.setAttribute('transform', skinLines ? 'translate(0, -15)' : 'translate(0, -11)');
      inner.appendChild(iconEl);

      if (skinLines) {
        skinLines.forEach((line, idx) => {
          const lineEl = document.createElementNS('http://www.w3.org/2000/svg', 'text');
          lineEl.setAttribute('class', 'hex-text-name hex-text-sub hex-skin-name');
          lineEl.setAttribute('y', idx === 0 ? 6 : 14);
          lineEl.style.fontSize = line.length > 12 ? '6.5px' : '7.5px';
          lineEl.textContent = line;
          inner.appendChild(lineEl);
        });
      } else {
        const textName = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        textName.setAttribute('class', 'hex-text-name hex-text-sub hex-skin-name');
        textName.setAttribute('y', 13);
        if (translatedName.length > 12) {
          textName.style.fontSize = '7.5px';
        } else if (translatedName.length > 9) {
          textName.style.fontSize = '8.2px';
        }
        textName.textContent = translatedName;
        inner.appendChild(textName);
      }

      const textSkinTag = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      textSkinTag.setAttribute('class', 'hex-skin-tag');
      textSkinTag.setAttribute('y', 23);
      textSkinTag.textContent = t('skinTag') || 'Skins';
      inner.appendChild(textSkinTag);
    } else {
      // Fallback for any other category
      const textName = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      textName.setAttribute('class', 'hex-text-name hex-text-centered');
      textName.setAttribute('y', 4);
      if (translatedName.length > 10) {
        textName.style.fontSize = '8.5px';
      }
      textName.textContent = translatedName;
      inner.appendChild(textName);
    }

    g.appendChild(inner);

    g.addEventListener('click', () => onHexClick(tile));
    hexGrid.appendChild(g);
  });
}

function onHexClick(tile) {
  if (!gameActive) {
    setText(systemMsg, 'sysMatchNotStarted');
    return;
  }
  if (isSpectatorMode) {
    setText(systemMsg, 'sysSpectatingViewOnly');
    return;
  }
  // In same_screen mode, player order alternates locally on the same device
  if (currentMode !== 'same_screen' && currentMode !== 'solo' && currentMode !== 'daily_solo' && myPlayerNum !== currentPlayer) {
    setText(systemMsg, 'sysNotYourTurn');
    return;
  }
  // When a hex is captured in 2-player modes, it is not open to writing a champion name; only unclaimed hexes are suitable
  if (currentMode !== 'solo' && currentMode !== 'daily_solo' && tile.owner !== 0) {
    setText(systemMsg, 'sysHexClaimed');
    return;
  }

  document.querySelectorAll('.hex-tile').forEach(el => el.classList.remove('selected'));
  const targetEl = document.getElementById(tile.id);
  if (targetEl) targetEl.classList.add('selected');

  selectedHexId = tile.id;
  updateSelectedDisplay();
  champInput.disabled = false;
  if (submitBtn) submitBtn.disabled = false;
  champInput.value = '';
  hideSuggestions();
  champInput.focus();
}

function escapeHtml(str) {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function getResolvedChampionName(rawInput) {
  let query = (rawInput || '').trim();
  if (!query) return '';
  if (query.toLowerCase() === 'rhaast') query = 'Kayn';

  // 1. Exact match (case-insensitive) - always valid even if short
  const exact = championPool.find(c => c.toLowerCase() === query.toLowerCase());
  if (exact) return exact;

  // Do not resolve partial names until at least 3 characters are typed
  if (query.length < 3) return query;

  // 2. Starts with query
  const starts = championPool.filter(c => c.toLowerCase().startsWith(query.toLowerCase()));
  if (starts.length > 0) {
    if (lockingToggle.checked) {
      const unlocked = starts.find(c => !usedChampions.includes(c));
      if (unlocked) return unlocked;
    }
    return starts[0];
  }

  // 3. Contains query
  const contains = championPool.filter(c => c.toLowerCase().includes(query.toLowerCase()));
  if (contains.length > 0) {
    if (lockingToggle.checked) {
      const unlocked = contains.find(c => !usedChampions.includes(c));
      if (unlocked) return unlocked;
    }
    return contains[0];
  }

  return query;
}

function updateSuggestions() {
  const query = champInput.value.trim().toLowerCase();
  const isInputAllowed = (currentMode === 'same_screen' || currentMode === 'solo' || currentMode === 'daily_solo' || myPlayerNum === currentPlayer);
  // Require at least 3 characters before displaying autocomplete suggestions
  if (!query || query.length < 3 || !gameActive || !isInputAllowed) {
    hideSuggestions();
    return;
  }

  const starts = [];
  const contains = [];

  championPool.forEach(name => {
    const lower = name.toLowerCase();
    if (lower.startsWith(query)) {
      starts.push(name);
    } else if (lower.includes(query)) {
      contains.push(name);
    }
  });

  const isLocked = (name) => lockingToggle.checked && usedChampions.includes(name);

  starts.sort((a, b) => {
    const aLocked = isLocked(a);
    const bLocked = isLocked(b);
    if (aLocked !== bLocked) return aLocked ? 1 : -1;
    return a.localeCompare(b);
  });

  contains.sort((a, b) => {
    const aLocked = isLocked(a);
    const bLocked = isLocked(b);
    if (aLocked !== bLocked) return aLocked ? 1 : -1;
    return a.localeCompare(b);
  });

  currentSuggestions = [...starts, ...contains].slice(0, 8);
  activeSuggestionIndex = -1;

  if (currentSuggestions.length === 0) {
    hideSuggestions();
    return;
  }

  renderSuggestions(query);
}

function renderSuggestions(query) {
  autocompleteList.innerHTML = '';
  currentSuggestions.forEach((name) => {
    const item = document.createElement('div');
    item.className = 'autocomplete-item';
    if (lockingToggle.checked && usedChampions.includes(name)) {
      item.classList.add('locked');
    }

    const nameSpan = document.createElement('span');
    const lower = name.toLowerCase();
    const matchIdx = lower.indexOf(query);
    if (matchIdx >= 0) {
      const before = name.substring(0, matchIdx);
      const match = name.substring(matchIdx, matchIdx + query.length);
      const after = name.substring(matchIdx + query.length);
      nameSpan.innerHTML = `${escapeHtml(before)}<strong class="match-highlight">${escapeHtml(match)}</strong>${escapeHtml(after)}`;
    } else {
      nameSpan.textContent = name;
    }

    item.appendChild(nameSpan);

    if (lockingToggle.checked && usedChampions.includes(name)) {
      const tag = document.createElement('span');
      tag.className = 'locked-tag';
      tag.textContent = tx('lockedTag');
      item.appendChild(tag);
    }

    item.addEventListener('mousedown', (e) => {
      e.preventDefault();
      champInput.value = name;
      hideSuggestions();
      sendMove();
    });

    autocompleteList.appendChild(item);
  });

  autocompleteList.classList.remove('hidden');
}

function hideSuggestions() {
  autocompleteList.classList.add('hidden');
  autocompleteList.innerHTML = '';
  currentSuggestions = [];
  activeSuggestionIndex = -1;
}

function moveActiveSuggestion(delta) {
  if (currentSuggestions.length === 0) return;
  activeSuggestionIndex += delta;
  if (activeSuggestionIndex < 0) activeSuggestionIndex = currentSuggestions.length - 1;
  if (activeSuggestionIndex >= currentSuggestions.length) activeSuggestionIndex = 0;

  const items = autocompleteList.querySelectorAll('.autocomplete-item');
  items.forEach((el, idx) => {
    if (idx === activeSuggestionIndex) {
      el.classList.add('active');
      el.scrollIntoView({ block: 'nearest' });
    } else {
      el.classList.remove('active');
    }
  });
}

champInput.addEventListener('input', updateSuggestions);

champInput.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown') {
    e.preventDefault();
    moveActiveSuggestion(1);
  } else if (e.key === 'ArrowUp') {
    e.preventDefault();
    moveActiveSuggestion(-1);
  } else if (e.key === 'Tab') {
    if (currentSuggestions.length > 0) {
      e.preventDefault();
      const selected = activeSuggestionIndex >= 0 ? currentSuggestions[activeSuggestionIndex] : currentSuggestions[0];
      champInput.value = selected;
      hideSuggestions();
    }
  } else if (e.key === 'Enter') {
    e.preventDefault();
    if (activeSuggestionIndex >= 0 && currentSuggestions[activeSuggestionIndex]) {
      champInput.value = currentSuggestions[activeSuggestionIndex];
    } else {
      champInput.value = getResolvedChampionName(champInput.value);
    }
    hideSuggestions();
    sendMove();
  } else if (e.key === 'Escape') {
    hideSuggestions();
  }
});

champInput.addEventListener('blur', () => {
  setTimeout(() => {
    hideSuggestions();
  }, 150);
});

if (submitBtn) {
  submitBtn.addEventListener('click', () => {
    if (activeSuggestionIndex >= 0 && currentSuggestions[activeSuggestionIndex]) {
      champInput.value = currentSuggestions[activeSuggestionIndex];
    } else {
      champInput.value = getResolvedChampionName(champInput.value);
    }
    hideSuggestions();
    sendMove();
  });
}

function sendMove() {
  const resolved = getResolvedChampionName(champInput.value);
  if (!selectedHexId || !resolved) return;
  champInput.value = resolved;
  socket.emit('submitMove', {
    hexId: selectedHexId,
    champName: resolved
  });
}

// 4. Move Success & Capture Cascade Animation
socket.on('moveSuccess', (data) => {
  if (data.champName && !usedChampions.includes(data.champName)) {
    usedChampions.push(data.champName);
  }
  hideSuggestions();
  champInput.value = '';
  champInput.disabled = true;
  if (submitBtn) submitBtn.disabled = true;
  selectedHexId = null;
  updateSelectedDisplay();

  if (data.mode === 'solo' || currentMode === 'daily_solo') {
    if (soloPoints) soloPoints.innerText = data.soloPoints;
    if (soloHexCount) soloHexCount.innerText = `${data.uniqueClaimed}/${data.totalHexes || 37}`;
    if (soloComboLbl) setText(soloComboLbl, 'comboGain', { pts: data.pointsEarned, count: data.moveHexCount });
    setText(systemMsg, 'sysMoveOk', { champ: data.champName, count: data.moveHexCount, pts: data.pointsEarned });
  } else {
    if (p1Score && data.p1Score !== undefined) p1Score.innerText = data.p1Score;
    if (p2Score && data.p2Score !== undefined) p2Score.innerText = data.p2Score;
  }

  applyCaptureStyle(data.primaryHexId, data.playerNum, data.champName, data.hexClaimCounts ? data.hexClaimCounts[data.primaryHexId] : undefined);

  if (data.stolenHexIds && data.stolenHexIds.length > 0) {
    data.stolenHexIds.forEach((hexId, index) => {
      setTimeout(() => {
        applyCaptureStyle(hexId, data.playerNum, data.champName, data.hexClaimCounts ? data.hexClaimCounts[hexId] : undefined);
      }, (index + 1) * 120);
    });
  }
});

function getChampionIconUrl(name) {
  if (!name) return '';
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `assets/champions/${slug}.png`;
}

function applyCaptureStyle(hexId, playerNum, champName, claimCount) {
  const el = document.getElementById(hexId);
  if (!el) return;

  el.classList.remove('owner-0', 'owner-1', 'owner-2', 'selected');
  el.classList.add(`owner-${playerNum}`, 'anim-capture');

  // Multi-claim blue tone progression for Solo-Bolo & Daily Solo mode
  if ((currentMode === 'solo' || currentMode === 'daily_solo') && playerNum === 1) {
    // Remove previous solo tiers
    el.classList.remove('solo-tier-1', 'solo-tier-2', 'solo-tier-3', 'solo-tier-4', 'solo-tier-5');
    
    // Determine claim count
    const tileObj = boardState.find(t => t.id === hexId);
    let count = claimCount;
    if (count === undefined) {
      if (tileObj && tileObj.claimedChampions) {
        if (champName && !tileObj.claimedChampions.includes(champName)) {
          tileObj.claimedChampions.push(champName);
        }
        count = tileObj.claimedChampions.length;
      } else {
        count = 1;
      }
    }
    const tier = Math.min(Math.max(count || 1, 1), 5);
    el.classList.add(`solo-tier-${tier}`);
  }

  // Update in boardState array
  const tileObj = boardState.find(t => t.id === hexId);
  if (tileObj) {
    tileObj.owner = playerNum;
    if (champName) {
      tileObj.claimedBy = champName;
      if (!tileObj.claimedChampions) tileObj.claimedChampions = [];
      if (!tileObj.claimedChampions.includes(champName)) tileObj.claimedChampions.push(champName);
    }
  }

  // Add brief floating champion name and picture that disappear after animation
  const inner = el.querySelector('.hex-inner');
  if (inner && champName) {
    // Remove any previous temporary popup if exists
    const existing = inner.querySelector('.hex-capture-badge');
    if (existing) existing.remove();

    const badgeGroup = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    badgeGroup.setAttribute('class', 'hex-capture-badge');

    // Champion portrait image directly below name
    const imgSize = 24;
    const champImg = document.createElementNS('http://www.w3.org/2000/svg', 'image');
    champImg.setAttribute('href', getChampionIconUrl(champName));
    champImg.setAttribute('x', -imgSize / 2);
    champImg.setAttribute('y', 0);
    champImg.setAttribute('width', imgSize);
    champImg.setAttribute('height', imgSize);
    champImg.setAttribute('class', 'hex-claimed-img');

    // Border ring for portrait
    const imgBorder = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    imgBorder.setAttribute('x', -imgSize / 2 - 1);
    imgBorder.setAttribute('y', -1);
    imgBorder.setAttribute('width', imgSize + 2);
    imgBorder.setAttribute('height', imgSize + 2);
    imgBorder.setAttribute('rx', 4);
    imgBorder.setAttribute('class', 'hex-claimed-border');

    // Champion name positioned above the picture
    const champLabel = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    champLabel.setAttribute('class', 'hex-claimed-champ');
    champLabel.setAttribute('y', -4);
    champLabel.textContent = champName;

    badgeGroup.appendChild(imgBorder);
    badgeGroup.appendChild(champImg);
    badgeGroup.appendChild(champLabel);
    inner.appendChild(badgeGroup);

    // Remove element after fadeout completes (2200ms)
    setTimeout(() => {
      badgeGroup.remove();
    }, 2300);
  }

  setTimeout(() => {
    el.classList.remove('anim-capture');
  }, 500);
}

// 5. Hex Rejection Shake Animation
socket.on('hexVibrate', ({ hexId, reason, code, params, playerNum, penalty }) => {
  const el = document.getElementById(hexId);
  if (el) {
    el.classList.add('anim-vibrate');
    setTimeout(() => {
      el.classList.remove('anim-vibrate');
    }, 450);
  }

  if (myPlayerNum === playerNum) {
    hideSuggestions();
    champInput.classList.add('error-shake');
    setTimeout(() => {
      champInput.classList.remove('error-shake');
    }, 450);
  }

  if ((currentMode === 'solo' || currentMode === 'daily_solo') && penalty) {
    if (soloPoints) soloPoints.innerText = penalty.totalPoints;
    if (soloComboLbl) setText(soloComboLbl, 'comboPenalty', { pts: penalty.penaltyPoints, n: penalty.mistakeCount });
    // The machine code wins; the English `reason` is only mapped when an older server sends no code.
    const hit = (code && serverCodeText(code, params, true)) || localizeServerText(reason);
    setText(systemMsg, 'sysPenalty', {
      reason: hit ? { t: hit.key, p: hit.params } : String(reason || ''),
      pts: penalty.penaltyPoints
    });
  } else {
    setCodedServerText(systemMsg, code, params, reason, false);
  }

});

// 6. Turn Lifecycle
socket.on('turnPass', (data) => {
  if (sessionReplaced || sessionEnded) return;
  const { reason, reasonCode, reasonParams, currentPlayer: nextPlayer } = data;
  currentPlayer = nextPlayer;
  applyTimerState(data); // `turnTimer` follows with the same values; applying either is idempotent
  updateTurnDisplay();
  if (reasonCode || reason) {
    setCodedServerText(systemMsg, reasonCode, reasonParams, reason, currentMode === 'solo' || currentMode === 'daily_solo');
  }

  hideSuggestions();
  document.querySelectorAll('.hex-tile').forEach(el => el.classList.remove('selected'));
  selectedHexId = null;
  updateSelectedDisplay();

  champInput.value = '';
  // In same_screen, solo, and daily_solo (unless spectator), local player can take turn
  const isInputAllowed = !isSpectatorMode && (currentMode === 'same_screen' || currentMode === 'solo' || currentMode === 'daily_solo' || myPlayerNum === currentPlayer);
  champInput.disabled = !isInputAllowed;
  if (submitBtn) submitBtn.disabled = !isInputAllowed;
});

function updateTurnDisplay() {
  if (isSpectatorMode) {
    setText(turnAnnounce, 'spectatorStatus');
    turnAnnounce.style.color = "#c084fc";
    return;
  }

  if (currentMode === 'daily_solo') {
    setText(turnAnnounce, 'sharedResultDailyTitle');
    turnAnnounce.style.color = "#facc15";
    return;
  }

  if (currentMode === 'solo') {
    setText(turnAnnounce, 'sharedResultSoloTitle');
    turnAnnounce.style.color = "#facc15";
    return;
  }

  const currentSide = { t: (currentPlayer === 1) ? 'p1Title' : 'p2Title' };
  if (currentMode === 'same_screen') {
    setText(turnAnnounce, 'turnSameScreen', { side: currentSide, n: currentPlayer });
    turnAnnounce.style.color = (currentPlayer === 1) ? '#38bdf8' : '#f43f5e';
  } else if (myPlayerNum === currentPlayer) {
    setText(turnAnnounce, 'turnYours', { side: currentSide });
    turnAnnounce.style.color = (myPlayerNum === 1) ? '#38bdf8' : '#f43f5e';
  } else {
    setText(turnAnnounce, 'turnOther', { side: currentSide });
    turnAnnounce.style.color = (currentPlayer === 1) ? '#60a5fa' : '#fb7185';
  }
}

// Translation key for the forfeit sub-text; `forfeitCause` ('left' | 'disconnect') is optional.
function forfeitSubKey(data) {
  const won = data.winner === myPlayerNum;
  if (data.forfeitCause === 'left') return won ? 'endgameForfeitLeftWinSub' : 'endgameForfeitLeftLossSub';
  return won ? 'endgameForfeitWinSub' : 'endgameForfeitLossSub';
}

socket.on('gameOver', (data) => {
  if (sessionReplaced) return;
  if (leftSession) return; // the user already left to the menu: no result modal over the lobby
  handleGameOver(data, { immediate: false });
});

function handleGameOver(data, { immediate }) {
  gameActive = false;
  sessionEnded = true;
  stopTimerTicker();
  clearOpponentAway();
  lastGameOverData = data;
  lastOptimalChampions = data.optimalChampions || [];
  const isForfeit = data.reason === 'forfeit';
  if (isForfeit) opponentGone = true; // `playerDisconnected` follows; rematch is impossible either way

  const { winner, p1Score: finalP1, p2Score: finalP2, mode, soloPoints: finalSolo, message, messageCode, messageParams } = data;
  const activeGameMode = mode || currentMode;

  if (activeGameMode === 'solo' || activeGameMode === 'daily_solo') {
    setText(turnAnnounce, 'turnChallengeDone');
    turnAnnounce.style.color = '#facc15';
    const finalScore = finalSolo || (soloPoints ? parseInt(soloPoints.innerText, 10) : 0);
    // gameOver.message is uncoded English from the server: mapped when recognised, else the client's own summary.
    const coded = messageCode && serverCodeText(messageCode, messageParams, true);
    if (coded) setText(systemMsg, coded.key, coded.params);
    else if (message && localizeServerText(message)) setServerText(systemMsg, message);
    else setText(systemMsg, 'sysSoloFinal', { score: finalScore });

    // Daily score is recorded by the server at gameOver; the client only refreshes what it shows.
    if (activeGameMode === 'daily_solo') {
      refreshDailyAfterGameOver();
    }
  } else {
    setText(turnAnnounce, winner === 0 ? 'turnDraw' : (winner === 1 ? 'turnBlueWins' : 'turnRedWins'));
    turnAnnounce.style.color = '#facc15';
    if (isForfeit) setText(systemMsg, forfeitSubKey(data));
    else setText(systemMsg, 'sysFinalScore', { p1: finalP1, p2: finalP2 });
  }

  champInput.disabled = true;
  if (submitBtn) submitBtn.disabled = true;

  // Open the End Game Options screen for ALL game modes (Online Summoners, Friend, Same Screen, Solo-Bolo)
  // With 1-second delay so players can see the final board capture & announcement first (none when resuming a finished game)
  if (immediate) {
    openEndgameModal(data);
  } else {
    setTimeout(() => {
      openEndgameModal(data);
    }, 1000);
  }
}

let lastRematchStatus = null;

function openEndgameModal(data) {
  if (!endgameModal) return;

  const mode = data.mode || currentMode;
  const isSolo = (mode === 'solo' || mode === 'daily_solo');
  const isSameScreen = mode === 'same_screen';

  // No rematch in the Daily Challenge (server answers DAILY_NO_REMATCH).
  if (btnEndgameRematch) btnEndgameRematch.classList.toggle('hidden', mode === 'daily_solo');

  if (isSolo) {
    // Solo-Bolo mode presentation
    if (endgameBadge) {
      setText(endgameBadge, 'endgameChallengeCompleted');
      endgameBadge.style.color = "#facc15";
    }
    if (endgameTitle) setText(endgameTitle, 'endgameRiftCleared');
    if (endgameSubtitle) setText(endgameSubtitle, 'endgameSoloSubtitle');
    if (mode === 'daily_solo') applyDailyRankToEndgame();

    if (endgameScoreSummary) endgameScoreSummary.classList.add('hidden');
    if (endgameSoloSummary) {
      endgameSoloSummary.classList.remove('hidden');
      if (endgameSoloScore) endgameSoloScore.innerText = data.soloPoints || (soloPoints ? soloPoints.innerText : 0);
      if (endgameSoloHexes) endgameSoloHexes.innerText = "37/37";
    }

    if (btnEndgameRematch) {
      if (mode === 'daily_solo') {
        btnEndgameRematch.disabled = true;
        if (rematchSubLabel) setText(rematchSubLabel, 'dailyPlayedAlready');
      } else {
        btnEndgameRematch.disabled = false;
        if (rematchSubLabel) setText(rematchSubLabel, 'endgameRematchSubSolo');
      }
    }
  } else {
    // 2-Player modes (Online Summoners, Friend, Same Screen)
    if (endgameScoreSummary) endgameScoreSummary.classList.remove('hidden');
    if (endgameSoloSummary) endgameSoloSummary.classList.add('hidden');

    const winner = data.winner;
    const p1 = data.p1Score !== undefined ? data.p1Score : (p1Score ? p1Score.innerText : 0);
    const p2 = data.p2Score !== undefined ? data.p2Score : (p2Score ? p2Score.innerText : 0);

    if (endgameP1Score) endgameP1Score.innerText = p1;
    if (endgameP2Score) endgameP2Score.innerText = p2;

    if (isSameScreen) {
      if (endgameTitle) setText(endgameTitle, 'endgameDuelFinished');
      if (endgameSubtitle) setText(endgameSubtitle, 'endgameSameScreenSubtitle');
      if (endgameBadge) {
        setText(endgameBadge, winner === 0 ? 'endgameDraw' : (winner === 1 ? 'endgameBlueSideWins' : 'endgameRedSideWins'));
        endgameBadge.style.color = winner === 1 ? "#38bdf8" : (winner === 2 ? "#f43f5e" : "#facc15");
      }
      if (btnEndgameRematch) {
        btnEndgameRematch.disabled = false;
        if (rematchSubLabel) setText(rematchSubLabel, 'endgameRematchSubSameScreen');
      }
    } else {
      if (endgameTitle) setText(endgameTitle, 'endgameMatchCompleted');
      if (endgameSubtitle) setText(endgameSubtitle, 'endgameChooseNextStep');
      if (winner === myPlayerNum) {
        setText(endgameBadge, 'endgameVictory');
        endgameBadge.style.color = "#4ade80";
      } else if (winner === 0) {
        setText(endgameBadge, 'endgameDraw');
        endgameBadge.style.color = "#facc15";
      } else {
        setText(endgameBadge, 'endgameDefeat');
        endgameBadge.style.color = "#f43f5e";
      }
      if (data.reason === 'forfeit' && winner !== 0) {
        const won = winner === myPlayerNum;
        setText(endgameBadge, won ? 'endgameForfeitWin' : 'endgameForfeitLoss');
        if (endgameSubtitle) setText(endgameSubtitle, forfeitSubKey(data));
      }
      if (btnEndgameRematch) {
        btnEndgameRematch.disabled = false;
        if (rematchSubLabel) setText(rematchSubLabel, 'endgameRematchSub');
      }
    }
  }

  // Update rule note on best champions
  const chainingActive = data.chainingEnabled !== undefined ? data.chainingEnabled : chainToggle.checked;
  if (bestChampsSubLabel) {
    setText(bestChampsSubLabel, 'endgameBestChampsSubRules', { chaining: { t: chainingActive ? 'rulesOn' : 'rulesOff' } });
  }
  if (bestChampsRulesNote) {
    setText(bestChampsRulesNote, 'bestChampsRulesNote', { chaining: { t: chainingActive ? 'bestChampsChainingOn' : 'bestChampsChainingOff' } });
  }

  if (lastRematchStatus) {
    updateRematchUI(lastRematchStatus);
  } else if (rematchStatusBanner) {
    rematchStatusBanner.classList.add('hidden');
  }

  // The opponent left or forfeited (possibly after this modal was scheduled): no rematch possible.
  if (opponentGone && !isSolo && !isSameScreen) {
    if (btnEndgameRematch) btnEndgameRematch.disabled = true;
    if (rematchStatusBanner) {
      rematchStatusBanner.classList.remove('hidden');
      if (rematchStatusText) setText(rematchStatusText, 'opponentLeftBanner');
    }
  }

  // Show modal and enable the persistent "MATCH OPTIONS" reopen button in header
  endgameModal.classList.remove('hidden');
  if (btnReopenEndgame) btnReopenEndgame.classList.remove('hidden');

  // If this was Daily Solo Challenge, automatically present the Daily Leaderboard modal to show final rankings
  if (mode === 'daily_solo') {
    setTimeout(() => {
      openLeaderboardModal();
    }, 700);
  }
}

// Reopen End Game Options Screen Button (top right header)
if (btnReopenEndgame) {
  btnReopenEndgame.addEventListener('click', () => {
    if (lastGameOverData) {
      endgameModal.classList.remove('hidden');
    }
  });
}

function updateRematchUI(status) {
  if (!status) return;
  lastRematchStatus = status;
  const { votedPlayerNums, needed } = status;
  // In single-client modes (same_screen, solo, daily_solo), playerNum is 1 so any vote counts as self-vote
  const isSingleClient = currentMode === 'same_screen' || currentMode === 'solo' || currentMode === 'daily_solo';
  const votesCount = votedPlayerNums.length;
  const hasVoted = isSingleClient ? votesCount > 0 : votedPlayerNums.includes(myPlayerNum);

  // 1. Post-game Rematch banner & button sub-label
  if (rematchStatusBanner) {
    rematchStatusBanner.classList.remove('hidden');
    if (hasVoted) {
      if (rematchStatusText) setText(rematchStatusText, 'endgameRematchYouVoted', { votes: votesCount, needed });
      if (btnEndgameRematch) btnEndgameRematch.disabled = true;
      if (rematchSubLabel) setText(rematchSubLabel, 'endgameRematchRequestedWait');
    } else {
      if (rematchStatusText) setText(rematchStatusText, 'endgameRematchOpponentWants', { votes: votesCount, needed });
    }
  }

  // 2. In-game Menu restart badge & live system announcement
  if (gameActive && needed > 1) {
    if (!hasVoted && votesCount > 0) {
      if (menuRestartBadge) menuRestartBadge.classList.remove('hidden');
      setText(systemMsg, 'sysOpponentWantsRestart');
    } else if (hasVoted && votesCount < needed) {
      if (menuRestartBadge) menuRestartBadge.classList.add('hidden');
      setText(systemMsg, 'sysRestartVoteRegistered', { votes: votesCount, needed });
    } else {
      if (menuRestartBadge) menuRestartBadge.classList.add('hidden');
    }
  }
}

// 1. Rematch Option Action
if (btnEndgameRematch) {
  btnEndgameRematch.addEventListener('click', () => {
    socket.emit('requestRematch');
    btnEndgameRematch.disabled = true;
    if (rematchSubLabel) setText(rematchSubLabel, 'endgameRematchRequestedWait');
    if (rematchStatusBanner) {
      rematchStatusBanner.classList.remove('hidden');
      if (rematchStatusText) setText(rematchStatusText, 'endgameRematchYouVoted', { votes: 1, needed: 2 });
    }
  });
}

// Listen for rematch status updates from server
socket.on('rematchStatusUpdate', (status) => {
  updateRematchUI(status);
});

// 2. Best Champions Option Action
if (btnEndgameBestChamps) {
  btnEndgameBestChamps.addEventListener('click', () => {
    renderBestChampionsList();
    bestChampsModal.classList.remove('hidden');
  });
}

if (btnCloseBestChamps) {
  btnCloseBestChamps.addEventListener('click', () => {
    bestChampsModal.classList.add('hidden');
  });
}

function renderBestChampionsList(filterQuery = '') {
  if (!bestChampsList) return;
  bestChampsList.innerHTML = '';

  const lang = currentLanguage || 'en';
  const t = (k) => (TRANSLATIONS[lang] && TRANSLATIONS[lang][k]) || (TRANSLATIONS['en'] && TRANSLATIONS['en'][k]) || '';

  const query = (filterQuery || '').trim().toLowerCase();
  const listToRender = (lastOptimalChampions || []).filter(c => 
    !query || c.name.toLowerCase().includes(query)
  );

  if (bestChampsCount) {
    bestChampsCount.innerText = t('bestChampsShowingCount')
      .replace('{count}', listToRender.length)
      .replace('{total}', (lastOptimalChampions || []).length);
  }

  if (listToRender.length === 0) {
    const emptyRow = document.createElement('div');
    emptyRow.style.padding = '20px';
    emptyRow.style.textAlign = 'center';
    emptyRow.style.color = '#94a3b8';
    setText(emptyRow, 'bestChampsNoMatches');
    bestChampsList.appendChild(emptyRow);
    return;
  }

  listToRender.forEach((champ, idx) => {
    const row = document.createElement('div');
    row.className = 'best-champ-row';

    const rankDiv = document.createElement('div');
    rankDiv.className = 'best-champ-rank';
    rankDiv.innerText = `#${idx + 1}`;

    const imgEl = document.createElement('img');
    imgEl.className = 'best-champ-avatar';
    imgEl.src = getChampionIconUrl(champ.name);
    imgEl.alt = champ.name;
    imgEl.onerror = () => { imgEl.style.display = 'none'; };

    const infoDiv = document.createElement('div');
    infoDiv.className = 'best-champ-info';

    const nameSpan = document.createElement('span');
    nameSpan.className = 'best-champ-name';
    nameSpan.innerText = champ.name;

    const critSpan = document.createElement('span');
    critSpan.className = 'best-champ-criteria';
    const localizedBestHex = champ.bestHexCriteria ? getTranslatedCriterion(champ.bestHexCriteria, getBoardCategoryForName(champ.bestHexCriteria)) : '';
    const criteriaSummary = champ.bestHexCriteria 
      ? t('bestChampsBestPlacement').replace('{crit}', localizedBestHex).replace('{count}', champ.totalBoardMatches)
      : t('bestChampsMatchesBoard').replace('{count}', champ.totalBoardMatches);
    critSpan.innerText = criteriaSummary;

    infoDiv.appendChild(nameSpan);
    infoDiv.appendChild(critSpan);

    const badgeDiv = document.createElement('div');
    badgeDiv.className = 'best-champ-stats-badge';

    const claimSpan = document.createElement('span');
    claimSpan.className = 'claim-potential';
    const hexWord = champ.maxSingleMoveClaim === 1 ? t('bestChampsHexSingle') : t('bestChampsHexPlural');
    claimSpan.innerText = `${champ.maxSingleMoveClaim} ${hexWord}`;

    const labelSpan = document.createElement('span');
    labelSpan.className = 'match-count';
    setText(labelSpan, 'bestChampsMaxSingleMove');

    badgeDiv.appendChild(claimSpan);
    badgeDiv.appendChild(labelSpan);

    row.appendChild(rankDiv);
    row.appendChild(imgEl);
    row.appendChild(infoDiv);
    row.appendChild(badgeDiv);

    bestChampsList.appendChild(row);
  });
}

if (bestChampsSearch) {
  bestChampsSearch.addEventListener('input', (e) => {
    renderBestChampionsList(e.target.value);
  });
}

// 3. Statistics Option Action
if (btnEndgameStatistics) {
  btnEndgameStatistics.addEventListener('click', () => {
    renderMatchStatistics();
    statisticsModal.classList.remove('hidden');
  });
}

if (btnCloseStatistics) {
  btnCloseStatistics.addEventListener('click', () => {
    statisticsModal.classList.add('hidden');
  });
}

function formatTime(seconds) {
  const s = Math.max(0, Math.round(seconds || 0));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  if (mins === 0) return tf('timeSec', { s: secs });
  return tf('timeMinSec', { m: mins, s: `${secs < 10 ? '0' : ''}${secs}` });
}

function renderMatchStatistics() {
  const mode = (lastGameOverData && lastGameOverData.mode) ? lastGameOverData.mode : currentMode;
  const isSolo = mode === 'solo' || mode === 'daily_solo';
  const lang = currentLanguage || 'en';
  const t = (k) => (TRANSLATIONS[lang] && TRANSLATIONS[lang][k]) || (TRANSLATIONS['en'] && TRANSLATIONS['en'][k]) || '';

  const stats = (lastGameOverData && lastGameOverData.stats) ? lastGameOverData.stats : {
    moves: [],
    playerStats: {
      1: { hexesOccupied: p1Score ? parseInt(p1Score.innerText) : 0, championsPlayed: [], hexesRetaken: 0, largestChain: 0, timeouts: 0, totalTimeSpent: 0 },
      2: { hexesOccupied: p2Score ? parseInt(p2Score.innerText) : 0, championsPlayed: [], hexesRetaken: 0, largestChain: 0, timeouts: 0, totalTimeSpent: 0 }
    }
  };

  const p1 = stats.playerStats[1] || { hexesOccupied: 0, championsPlayed: [], hexesRetaken: 0, largestChain: 0, timeouts: 0, totalTimeSpent: 0 };
  const p2 = stats.playerStats[2] || { hexesOccupied: 0, championsPlayed: [], hexesRetaken: 0, largestChain: 0, timeouts: 0, totalTimeSpent: 0 };

  const totalHexes = 37;
  const p1Territory = Math.round((p1.hexesOccupied / totalHexes) * 100);
  const p2Territory = Math.round((p2.hexesOccupied / totalHexes) * 100);

  // Helper to build champion badge chips with portraits
  function buildChampionChips(champsList) {
    if (!champsList || champsList.length === 0) return `<em>${t('selectedNone') || 'None'}</em>`;
    return `
      <div class="champs-tag-list">
        ${champsList.map(name => `
          <div class="champ-stat-tag">
            <img class="champ-stat-avatar" src="${getChampionIconUrl(name)}" alt="${escapeHtml(name)}" data-hide-on-error="1">
            <span>${escapeHtml(name)}</span>
          </div>
        `).join('')}
      </div>
    `;
  }

  if (isSolo) {
    // Solo-Bolo Statistics Display
    const finalPts = (lastGameOverData && lastGameOverData.soloPoints) ? lastGameOverData.soloPoints : (soloPoints ? soloPoints.innerText : 0);
    const avgPtsPerMove = p1.championsPlayed.length > 0 ? (finalPts / p1.championsPlayed.length).toFixed(1) : 0;

    if (statsOverviewGrid) {
      statsOverviewGrid.innerHTML = `
        <div class="side-stats-card solo-stats-card">
          <div class="side-stats-header">${t('statsSoloSummaryHeader') || '👑 SOLO-BOLO PERFORMANCE SUMMARY'}</div>
          <div class="stat-item"><span class="stat-label">${t('statFinalScore') || 'Final Score'}</span><span class="stat-value stat-value-score">${finalPts} ${t('statPtsWord') || 'PTS'}</span></div>
          <div class="stat-item"><span class="stat-label">${t('statBoardProgress') || 'Board Progress'}</span><span class="stat-value">${p1.hexesOccupied}/37 ${t('statClaimedFull') || 'Hexes Claimed (100%)'}</span></div>
          <div class="stat-item"><span class="stat-label">${t('statTotalTimeElapsed') || 'Total Time Elapsed'}</span><span class="stat-value stat-value-blue">${formatTime(p1.totalTimeSpent)}</span></div>
          <div class="stat-item"><span class="stat-label">${t('statUniqueChamps') || 'Unique Champions Played'}</span><span class="stat-value">${p1.championsPlayed.length}</span></div>
          <div class="stat-item"><span class="stat-label">${t('statLargestCombo') || 'Largest Multi-Hex Combo'}</span><span class="stat-value">${p1.largestChain} ${t('statHexInOneTurn') || 'hexes in one turn'}</span></div>
          <div class="stat-item"><span class="stat-label">${t('statAvgPointsMove') || 'Average Points Per Move'}</span><span class="stat-value">${avgPtsPerMove} ${t('statPtsWord') || 'pts'}</span></div>
        </div>
      `;
    }

    if (statsChampsComparison) {
      statsChampsComparison.innerHTML = `
        <div class="champs-played-box champs-played-box-wide">
          <strong class="champs-pool-title pool-gold">${t('statSummonerRoster') || 'Summoner Champion Roster'} (${p1.championsPlayed.length} ${t('statChampsUsed') || 'Champions Used'}):</strong>
          ${buildChampionChips(p1.championsPlayed)}
        </div>
      `;
    }

    if (statsHighlights) {
      const highlights = [];
      highlights.push({
        icon: '🏆',
        title: t('hlRiftConquerorTitle') || 'Rift Conqueror',
        desc: (t('hlRiftConquerorDesc') || 'Captured all 37 hexes to amass a colossal {pts} points!').replace('{pts}', finalPts)
      });
      if (p1.largestChain > 1) {
        highlights.push({
          icon: '⚡',
          title: t('hlComboMasterTitle') || 'Combo Master',
          desc: (t('hlComboMasterDesc') || 'Chained {chain} hexes in a single decisive play!').replace('{chain}', p1.largestChain)
        });
      }
      highlights.push({
        icon: '⏱️',
        title: t('hlPacePrecisionTitle') || 'Pace & Precision',
        desc: (t('hlPacePrecisionDesc') || 'Completed the entire challenge in {time}.').replace('{time}', formatTime(p1.totalTimeSpent))
      });
      highlights.push({
        icon: '📚',
        title: t('hlLolKnowledgeTitle') || 'LoL Knowledge Depth',
        desc: (t('hlLolKnowledgeDesc') || 'Leveraged {count} distinct champion criteria matches.').replace('{count}', p1.championsPlayed.length)
      });

      statsHighlights.innerHTML = highlights.map(h => `
        <div class="highlight-badge">
          <span class="highlight-icon">${h.icon}</span>
          <div class="highlight-content">
            <span class="highlight-title">${h.title}</span>
            <span class="highlight-desc">${h.desc}</span>
          </div>
        </div>
      `).join('');
    }
    return;
  }

  // 2-Player modes (Online Summoners, Friend, Same Screen)
  const isSameScreen = mode === 'same_screen';
  const p1TitleText = isSameScreen ? (t('statPlayer1Blue') || 'PLAYER 1 (BLUE)') : (t('statBlueSide') || '🔵 BLUE SIDE');
  const p2TitleText = isSameScreen ? (t('statPlayer2Red') || 'PLAYER 2 (RED)') : (t('statRedSide') || '🔴 RED SIDE');
  const hexUnit = t('statHexWord') || 'hex(es)';

  // Render overview cards with Total Time Spent
  if (statsOverviewGrid) {
    statsOverviewGrid.innerHTML = `
      <div class="side-stats-card blue-side">
        <div class="side-stats-header">${p1TitleText}</div>
        <div class="stat-item"><span class="stat-label">${t('statHexesOccupied') || 'Hexes Occupied'}</span><span class="stat-value">${p1.hexesOccupied} (${p1Territory}%)</span></div>
        <div class="stat-item"><span class="stat-label">${t('statTotalTimeUsed') || 'Total Time Used'}</span><span class="stat-value stat-value-blue">${formatTime(p1.totalTimeSpent)}</span></div>
        <div class="stat-item"><span class="stat-label">${t('statChampsDrafted') || 'Champions Drafted'}</span><span class="stat-value">${p1.championsPlayed.length}</span></div>
        <div class="stat-item"><span class="stat-label">${t('statTerritoryRetaken') || 'Territory Retaken'}</span><span class="stat-value">${p1.hexesRetaken} ${hexUnit}</span></div>
        <div class="stat-item"><span class="stat-label">${t('statLargestChain') || 'Largest Combo / Chain'}</span><span class="stat-value">${p1.largestChain} ${hexUnit}</span></div>
        <div class="stat-item"><span class="stat-label">${t('statTimeoutsIncurred') || 'Timeouts Incurred'}</span><span class="stat-value">${p1.timeouts || 0}</span></div>
      </div>
      <div class="side-stats-card red-side">
        <div class="side-stats-header">${p2TitleText}</div>
        <div class="stat-item"><span class="stat-label">${t('statHexesOccupied') || 'Hexes Occupied'}</span><span class="stat-value">${p2.hexesOccupied} (${p2Territory}%)</span></div>
        <div class="stat-item"><span class="stat-label">${t('statTotalTimeUsed') || 'Total Time Used'}</span><span class="stat-value stat-value-red">${formatTime(p2.totalTimeSpent)}</span></div>
        <div class="stat-item"><span class="stat-label">${t('statChampsDrafted') || 'Champions Drafted'}</span><span class="stat-value">${p2.championsPlayed.length}</span></div>
        <div class="stat-item"><span class="stat-label">${t('statTerritoryRetaken') || 'Territory Retaken'}</span><span class="stat-value">${p2.hexesRetaken} ${hexUnit}</span></div>
        <div class="stat-item"><span class="stat-label">${t('statLargestChain') || 'Largest Combo / Chain'}</span><span class="stat-value">${p2.largestChain} ${hexUnit}</span></div>
        <div class="stat-item"><span class="stat-label">${t('statTimeoutsIncurred') || 'Timeouts Incurred'}</span><span class="stat-value">${p2.timeouts || 0}</span></div>
      </div>
    `;
  }

  // Render written champions comparison with portraits
  if (statsChampsComparison) {
    statsChampsComparison.innerHTML = `
      <div class="champs-played-box">
        <strong class="champs-pool-title pool-blue">${p1TitleText} ${t('statPool') || 'Pool'} (${p1.championsPlayed.length}):</strong>
        ${buildChampionChips(p1.championsPlayed)}
      </div>
      <div class="champs-played-box">
        <strong class="champs-pool-title pool-red">${p2TitleText} ${t('statPool') || 'Pool'} (${p2.championsPlayed.length}):</strong>
        ${buildChampionChips(p2.championsPlayed)}
      </div>
    `;
  }

  // Render creative tactical highlights & awards
  if (statsHighlights) {
    const highlights = [];

    // Speed / Time Efficiency award
    if (p1.totalTimeSpent > 0 && p2.totalTimeSpent > 0) {
      if (p1.totalTimeSpent < p2.totalTimeSpent) {
        highlights.push({
          icon: '⚡',
          title: (t('hlSpeedDemonTitle') || 'Speed Demon: {side}').replace('{side}', p1TitleText),
          desc: (t('hlSpeedDemonDesc') || 'Completed turns faster with {time1} total thinking time vs {time2}.')
            .replace('{time1}', formatTime(p1.totalTimeSpent))
            .replace('{time2}', formatTime(p2.totalTimeSpent))
        });
      } else if (p2.totalTimeSpent < p1.totalTimeSpent) {
        highlights.push({
          icon: '⚡',
          title: (t('hlSpeedDemonTitle') || 'Speed Demon: {side}').replace('{side}', p2TitleText),
          desc: (t('hlSpeedDemonDesc') || 'Completed turns faster with {time1} total thinking time vs {time2}.')
            .replace('{time1}', formatTime(p2.totalTimeSpent))
            .replace('{time2}', formatTime(p1.totalTimeSpent))
        });
      }
    }

    // Most aggressive reclaimer award
    if (p1.hexesRetaken > p2.hexesRetaken) {
      highlights.push({
        icon: '⚔️',
        title: (t('hlHexReclaimerTitle') || 'Hex Reclaimer: {side}').replace('{side}', p1TitleText),
        desc: (t('hlHexReclaimerDesc') || 'Stole back {retaken} occupied territory from opponent!').replace('{retaken}', p1.hexesRetaken)
      });
    } else if (p2.hexesRetaken > p1.hexesRetaken) {
      highlights.push({
        icon: '⚔️',
        title: (t('hlHexReclaimerTitle') || 'Hex Reclaimer: {side}').replace('{side}', p2TitleText),
        desc: (t('hlHexReclaimerDesc') || 'Stole back {retaken} occupied territory from opponent!').replace('{retaken}', p2.hexesRetaken)
      });
    } else if (p1.hexesRetaken > 0) {
      highlights.push({
        icon: '⚔️',
        title: t('hlEvenTurfWarTitle') || 'Even Turf War',
        desc: (t('hlEvenTurfWarDesc') || 'Both sides stole {retaken} hexes each in fierce counterplay!').replace('{retaken}', p1.hexesRetaken)
      });
    }

    // Largest chain master award
    if (p1.largestChain > p2.largestChain) {
      highlights.push({
        icon: '🌟',
        title: (t('hlChainMaestroTitle') || 'Chain Maestro: {side}').replace('{side}', p1TitleText),
        desc: (t('hlChainMaestroDesc') || 'Executed a massive {chain}-hex strike in a single move!').replace('{chain}', p1.largestChain)
      });
    } else if (p2.largestChain > p1.largestChain) {
      highlights.push({
        icon: '🌟',
        title: (t('hlChainMaestroTitle') || 'Chain Maestro: {side}').replace('{side}', p2TitleText),
        desc: (t('hlChainMaestroDesc') || 'Executed a massive {chain}-hex strike in a single move!').replace('{chain}', p2.largestChain)
      });
    } else if (p1.largestChain > 1) {
      highlights.push({
        icon: '🌟',
        title: t('hlEqualPrecisionTitle') || 'Equal Precision',
        desc: (t('hlEqualPrecisionDesc') || 'Both players matched peak moves of {chain} hexes!').replace('{chain}', p1.largestChain)
      });
    }

    // Lore / Diversity Master award
    if (p1.championsPlayed.length > p2.championsPlayed.length) {
      highlights.push({
        icon: '📜',
        title: (t('hlRosterScholarTitle') || 'Roster Scholar: {side}').replace('{side}', p1TitleText),
        desc: (t('hlRosterScholarDesc') || 'Deployed a broader roster of {count} distinct champions.').replace('{count}', p1.championsPlayed.length)
      });
    } else if (p2.championsPlayed.length > p1.championsPlayed.length) {
      highlights.push({
        icon: '📜',
        title: (t('hlRosterScholarTitle') || 'Roster Scholar: {side}').replace('{side}', p2TitleText),
        desc: (t('hlRosterScholarDesc') || 'Deployed a broader roster of {count} distinct champions.').replace('{count}', p2.championsPlayed.length)
      });
    }

    // Clock Discipline
    const p1Timeouts = p1.timeouts || 0;
    const p2Timeouts = p2.timeouts || 0;
    if (p1Timeouts === 0 && p2Timeouts === 0) {
      highlights.push({
        icon: '⏱️',
        title: t('hlClockDisciplineTitle') || 'Flawless Clock Control',
        desc: t('hlClockDisciplineDesc') || 'Zero timeouts occurred from either summoner across the match!'
      });
    } else if (p1Timeouts < p2Timeouts) {
      highlights.push({
        icon: '⏱️',
        title: (t('hlDisciplinedSummonerTitle') || 'Disciplined Summoner: {side}').replace('{side}', p1TitleText),
        desc: t('hlDisciplinedSummonerDesc') || 'Maintained clock discipline and suffered fewer timeouts.'
      });
    } else if (p2Timeouts < p1Timeouts) {
      highlights.push({
        icon: '⏱️',
        title: (t('hlDisciplinedSummonerTitle') || 'Disciplined Summoner: {side}').replace('{side}', p2TitleText),
        desc: t('hlDisciplinedSummonerDesc') || 'Maintained clock discipline and suffered fewer timeouts.'
      });
    }

    statsHighlights.innerHTML = highlights.map(h => `
      <div class="highlight-badge">
        <span class="highlight-icon">${h.icon}</span>
        <div class="highlight-content">
          <span class="highlight-title">${h.title}</span>
          <span class="highlight-desc">${h.desc}</span>
        </div>
      </div>
    `).join('');
  }
}

// 4. Review Option Action
if (btnEndgameReview) {
  btnEndgameReview.addEventListener('click', () => {
    // Hide modal so players can inspect board, territory, claims, and scores freely
    endgameModal.classList.add('hidden');
    setText(systemMsg, 'sysReviewMode');
  });
}

// 5. Share Results Action
if (btnEndgameShare) {
  btnEndgameShare.addEventListener('click', async () => {
    // Construct match summary and direct outcome link for sharing
    let shareText = '';
    let directResultUrl;
    const isSolo = (lastGameOverData && (lastGameOverData.mode === 'solo' || lastGameOverData.mode === 'daily_solo')) || currentMode === 'solo' || currentMode === 'daily_solo';
    
    if (isSolo) {
      const isDaily = (lastGameOverData && lastGameOverData.mode === 'daily_solo') || currentMode === 'daily_solo';
      const modeKey = isDaily ? 'daily_solo' : 'solo';
      const modeLabel = tx(isDaily ? 'sharedResultDailyTitle' : 'sharedResultSoloTitle');
      const score = (lastGameOverData && lastGameOverData.soloPoints) ? lastGameOverData.soloPoints : (soloPoints ? soloPoints.innerText : 0);
      const urlParams = new URLSearchParams();
      urlParams.set('result', '1');
      urlParams.set('mode', modeKey);
      urlParams.set('score', String(score));
      directResultUrl = `${window.location.origin}/game?${urlParams.toString()}`;

      shareText = tf('shareTextSolo', { mode: modeLabel, score, url: directResultUrl });
    } else {
      const p1 = (lastGameOverData && lastGameOverData.p1Score !== undefined) ? lastGameOverData.p1Score : (p1Score ? p1Score.innerText : 0);
      const p2 = (lastGameOverData && lastGameOverData.p2Score !== undefined) ? lastGameOverData.p2Score : (p2Score ? p2Score.innerText : 0);
      const winner = (lastGameOverData && lastGameOverData.winner !== undefined) ? lastGameOverData.winner : (p1 > p2 ? 1 : (p2 > p1 ? 2 : 0));
      const outcome = tx(winner === 0 ? 'shareOutcomeDraw' : (winner === 1 ? 'shareOutcomeBlue' : 'shareOutcomeRed'));

      const urlParams = new URLSearchParams();
      urlParams.set('result', '1');
      urlParams.set('mode', 'duel');
      urlParams.set('winner', String(winner));
      urlParams.set('p1', String(p1));
      urlParams.set('p2', String(p2));
      directResultUrl = `${window.location.origin}/game?${urlParams.toString()}`;

      shareText = tf('shareTextDuel', { outcome, p1, p2, url: directResultUrl });
    }

    let shared = false;
    if (navigator.share) {
      try {
        await navigator.share({
          title: tx('shareResultsTitle'),
          text: shareText,
          url: directResultUrl
        });
        shared = true;
      } catch {
        // Fallback to clipboard if user dismissed or cancelled share sheet
      }
    }

    if (!shared) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(shareText).then(() => {
          showShareNotification();
        }).catch(() => {
          fallbackCopyText(shareText);
        });
      } else {
        fallbackCopyText(shareText);
      }
    }
  });
}

function showShareNotification() {
  if (endgameShareSub) {
    setText(endgameShareSub, 'endgameShareCopied', null, '✅ ');
    endgameShareSub.style.color = '#4ade80';
    setTimeout(() => {
      setText(endgameShareSub, 'endgameShareSub');
      endgameShareSub.style.color = '';
    }, 2800);
  }
}

function fallbackCopyText(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.focus();
  ta.select();
  try {
    document.execCommand('copy');
    showShareNotification();
  } catch { /* ignore */ }
  document.body.removeChild(ta);
}

// 6. Back to Menu Option Action
if (btnEndgameMenu) {
  btnEndgameMenu.addEventListener('click', () => {
    leftSession = true;
    socket.emit('leaveGame');
    gameActive = false;
    activeFriendRoomCode = '';

    // Reset modals
    if (endgameModal) endgameModal.classList.add('hidden');
    if (bestChampsModal) bestChampsModal.classList.add('hidden');
    if (statisticsModal) statisticsModal.classList.add('hidden');
    if (btnReopenEndgame) btnReopenEndgame.classList.add('hidden');

    // Reset scoreboards
    if (p1Score) p1Score.innerText = '0';
    if (p2Score) p2Score.innerText = '0';
    if (soloHexCount) soloHexCount.innerText = '0/37';
    if (soloPoints) soloPoints.innerText = '0';
    if (soloComboLbl) setText(soloComboLbl, 'ptsLabel');

    // Reset UI state
    if (activeRoomDisplay) activeRoomDisplay.innerText = '----';
    champInput.value = '';
    champInput.disabled = true;
    if (submitBtn) submitBtn.disabled = true;
    selectedHexId = null;
    turnAnnounce.innerText = '';
    systemMsg.innerText = '';

    // Direct player into game modes menu (start screen)
    showScreen(startScreen);
  });
}

// Sent only on leaveGame, an anonymous drop, an expired grace period and after a forfeit
// (a short connection loss is `opponentConnectionChanged` instead).
socket.on('playerDisconnected', () => {
  if (sessionReplaced) return;
  opponentGone = true;
  clearOpponentAway();
  if (!sessionEnded) setText(systemMsg, 'opponentLeftMsg'); // keep the forfeit result text after gameOver
  if (rematchStatusBanner) {
    rematchStatusBanner.classList.remove('hidden');
    if (rematchStatusText) setText(rematchStatusText, 'opponentLeftBanner');
  }
  if (btnEndgameRematch) btnEndgameRematch.disabled = true;
});

const KNOWN_ERROR_CODES = ['ROOM_NOT_FOUND', 'SETTINGS_LOCKED', 'DAILY_NO_REMATCH', 'INVALID_REQUEST', 'SERVER_BUSY', 'AUTH_REQUIRED', 'DAILY_ALREADY_PLAYED', 'GAME_OVER', 'SESSION_REPLACED'];
// Move errors that carry a code but need a different translation key than err_<code>.
const MOVE_ERROR_CODES = ['NOT_YOUR_TURN', 'HEX_NOT_FOUND', 'HEX_NOT_NEUTRAL'];

socket.on('errorMsg', (msg, code) => {
  if (sessionReplaced) return;
  if (code === 'SESSION_REPLACED') {
    handleSessionReplaced();
    return;
  }
  if (code === 'GAME_OVER') {
    // A move reached an already finished game: no alert, just a status line.
    setText(systemMsg, 'err_GAME_OVER');
    return;
  }
  if (code === 'AUTH_REQUIRED') {
    recoverFromAuthRequired();
    return;
  }
  if (code === 'DAILY_ALREADY_PLAYED') {
    // No game starts; show the "already played" state instead of an alert.
    if (optionsStartBtn) optionsStartBtn.disabled = true;
    if (optionsStatus) {
      setText(optionsStatus, 'err_DAILY_ALREADY_PLAYED', null, '⚠️ ');
      optionsStatus.style.color = "#facc15";
    }
    refreshDailyPlayedState();
    return;
  }
  if (code && MOVE_ERROR_CODES.includes(code)) {
    // In-game move error: status line instead of a blocking alert.
    setCodedServerText(systemMsg, code, null, msg, false);
    return;
  }
  // Localized message by server code; uncoded errors are matched against the known English texts, else shown as received.
  const hit = (code && KNOWN_ERROR_CODES.includes(code)) ? { key: `err_${code}` } : localizeServerText(msg);
  const text = hit ? tx(hit.key) : msg;
  // Reset the "connecting/creating" state so the options screen never stays locked.
  if (optionsStatus) {
    if (hit) setText(optionsStatus, hit.key, hit.params); else optionsStatus.innerText = String(msg || '');
    optionsStatus.style.color = "#ef4444";
  }
  if (optionsStartBtn) optionsStartBtn.disabled = false;
  if (roomInput) roomInput.disabled = false;
  alert(text);
});

// The server drops the connection after sustained rate-limit abuse and socket.io will not auto-reconnect.
socket.on('disconnect', (reason) => {
  if (reason !== 'io server disconnect') return;
  gameActive = false;
  const text = tx('connectionLost');
  if (optionsStatus) {
    setText(optionsStatus, 'connectionLost');
    optionsStatus.style.color = "#ef4444";
  }
  if (systemMsg) setText(systemMsg, 'connectionLost');
  if (optionsStartBtn) optionsStartBtn.disabled = true;
  alert(text);
});

// Per-IP connection cap: the server rejects the handshake with TOO_MANY_CONNECTIONS. Show it once, stop socket.io's
// own retries and retry manually with a growing delay (30 s, 60 s, ... capped at 5 min) instead of hammering.
let tooManyConnAttempts = 0;
let tooManyConnTimer = null;
socket.on('connect', () => {
  tooManyConnAttempts = 0;
});
socket.on('connect_error', (err) => {
  if (!err || err.message !== 'TOO_MANY_CONNECTIONS') return;
  socket.disconnect();
  if (tooManyConnAttempts === 0) {
    if (optionsStatus) {
      setText(optionsStatus, 'tooManyConnections');
      optionsStatus.style.color = "#ef4444";
    }
    if (systemMsg) setText(systemMsg, 'tooManyConnections');
    alert(tx('tooManyConnections'));
  }
  const delay = Math.min(30000 * 2 ** tooManyConnAttempts, 300000);
  tooManyConnAttempts += 1;
  clearTimeout(tooManyConnTimer);
  tooManyConnTimer = setTimeout(() => socket.connect(), delay);
});

// ==========================================================================
// Guest identity (server-issued token) and daily run state
// ==========================================================================
const PLAYER_TOKEN_KEY = 'rift_player_token';
const playerState = { playerId: null, nickname: '', ready: false };
let dailyMeState = null; // last GET /api/leaderboard/daily/me result
let lastStartEmit = null; // last "start game" emit, retried once after AUTH_REQUIRED
let authRetried = false;
let identityPromise = null;

function getPlayerToken() {
  try { return localStorage.getItem(PLAYER_TOKEN_KEY) || ''; } catch { return ''; }
}

function setPlayerToken(token) {
  try { localStorage.setItem(PLAYER_TOKEN_KEY, token); } catch { /* ignore */ }
}

function clearPlayerToken() {
  try { localStorage.removeItem(PLAYER_TOKEN_KEY); } catch { /* ignore */ }
}

function authHeaders(extra) {
  const token = getPlayerToken();
  return Object.assign(token ? { Authorization: `Bearer ${token}` } : {}, extra || {});
}

function showNonBlockingNotice(key) {
  console.warn(tx(key));
  if (optionsStatus) {
    setText(optionsStatus, key, null, '⚠️ ');
    optionsStatus.style.color = "#facc15";
  }
}

function applyPlayerNickname(nickname) {
  playerState.nickname = nickname || '';
  if (playerNicknameInput && nickname) playerNicknameInput.value = nickname;
  try { if (nickname) localStorage.setItem('rift_summoner_nickname', nickname); } catch { /* ignore */ }
}

// Creates a guest player. Resolves true on success; false on failure (429 shows a localized notice and play continues anonymously).
async function createPlayer() {
  let desired = '';
  try { desired = (localStorage.getItem('rift_summoner_nickname') || '').trim(); } catch { /* ignore */ }
  if (playerNicknameInput && playerNicknameInput.value.trim()) desired = playerNicknameInput.value.trim();
  try {
    const res = await fetch(window.RiftServer.url('/api/player'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(desired ? { nickname: desired } : {})
    });
    if (res.status === 201) {
      const data = await res.json();
      setPlayerToken(data.token);
      playerState.playerId = data.playerId;
      applyPlayerNickname(data.nickname);
      playerState.ready = true;
      return true;
    }
    if (res.status === 400 && desired) {
      // Stored nickname rejected by the server: retry once with a generated one.
      try { localStorage.removeItem('rift_summoner_nickname'); } catch { /* ignore */ }
      if (playerNicknameInput) playerNicknameInput.value = '';
      const retry = await fetch(window.RiftServer.url('/api/player'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}'
      });
      if (retry.status === 201) {
        const data = await retry.json();
        setPlayerToken(data.token);
        playerState.playerId = data.playerId;
        applyPlayerNickname(data.nickname);
        playerState.ready = true;
        return true;
      }
    }
    if (res.status === 429) showNonBlockingNotice('playerRateLimited');
  } catch (err) {
    console.error('Failed to create player:', err);
  }
  return false;
}

// Makes sure a valid token exists (validates it with /me; a 401 or a missing token creates a new player).
async function ensurePlayer() {
  if (getPlayerToken()) {
    try {
      const res = await fetch(window.RiftServer.url('/api/player/me'), { headers: authHeaders() });
      if (res.ok) {
        const data = await res.json();
        playerState.playerId = data.playerId;
        applyPlayerNickname(data.nickname);
        playerState.ready = true;
        return true;
      }
      if (res.status === 401) {
        clearPlayerToken();
        return createPlayer();
      }
    } catch (err) {
      console.error('Failed to verify player:', err);
      return false;
    }
    return false;
  }
  return createPlayer();
}

// PATCH /api/player/me. Resolves true when the server accepted (or nothing to do).
async function updatePlayerNickname(nick) {
  if (!playerState.ready || !getPlayerToken()) return true; // anonymous: nothing to sync
  try {
    const res = await fetch(window.RiftServer.url('/api/player/me'), {
      method: 'PATCH',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ nickname: nick })
    });
    if (res.ok) {
      const data = await res.json();
      applyPlayerNickname(data.nickname);
      return true;
    }
    if (res.status === 400) {
      showNonBlockingNotice('nicknameInvalid');
      return false;
    }
    if (res.status === 401) {
      clearPlayerToken();
      playerState.ready = false;
      if (await createPlayer()) {
        socket.disconnect().connect();
        return updatePlayerNickname(nick);
      }
    }
  } catch (err) {
    console.error('Failed to update nickname:', err);
  }
  return false;
}

if (playerNicknameInput) {
  playerNicknameInput.addEventListener('blur', () => {
    const nick = playerNicknameInput.value.trim();
    if (nick && nick !== playerState.nickname) {
      updatePlayerNickname(nick).then((ok) => { if (!ok) playerNicknameInput.value = playerState.nickname; });
    }
  });
}

function emitStart(event, payload) {
  lastStartEmit = { event, payload };
  authRetried = false;
  socket.emit(event, payload);
}

// AUTH_REQUIRED: create a new player, reconnect with the new token and retry the last start once.
async function recoverFromAuthRequired() {
  if (authRetried || !lastStartEmit) {
    if (optionsStatus) { setText(optionsStatus, 'err_AUTH_REQUIRED'); optionsStatus.style.color = "#ef4444"; }
    if (optionsStartBtn) optionsStartBtn.disabled = false;
    return;
  }
  authRetried = true;
  clearPlayerToken();
  playerState.ready = false;
  const pending = lastStartEmit;
  if (!(await createPlayer())) {
    if (optionsStartBtn) optionsStartBtn.disabled = false;
    return;
  }
  socket.once('connect', () => socket.emit(pending.event, pending.payload));
  socket.disconnect().connect();
}

async function fetchDailyMe() {
  if (!getPlayerToken()) return null;
  try {
    const res = await fetch(window.RiftServer.url('/api/leaderboard/daily/me'), { headers: authHeaders() });
    if (res.ok) return await res.json();
  } catch (err) {
    console.error('Failed to fetch daily state:', err);
  }
  return null;
}

// Options screen: disable start and show the result when the server says today's run is used.
async function refreshDailyPlayedState() {
  await identityPromise;
  const me = await fetchDailyMe();
  if (me) dailyMeState = me;
  if (!me || !me.played || currentMode !== 'daily_solo') return;
  if (optionsStartBtn) optionsStartBtn.disabled = true;
  if (!optionsStatus) return;
  if (me.status === 'finished') {
    if (me.rank) setText(optionsStatus, 'dailyPlayedSummary', { score: me.score, rank: me.rank }, '⚠️ ');
    else setText(optionsStatus, 'dailyPlayedSummaryNoRank', { score: me.score }, '⚠️ ');
  } else {
    setText(optionsStatus, 'dailyRunInProgress', null, '⚠️ ');
  }
  optionsStatus.style.color = "#facc15";
}

function applyDailyRankToEndgame() {
  if (!endgameSubtitle || !dailyMeState || dailyMeState.status !== 'finished' || !dailyMeState.rank) return;
  setText(endgameSubtitle, 'endgameSoloSubtitleRank', {
    sub: { t: 'endgameSoloSubtitle' },
    rank: { t: 'endgameDailyRank', p: { rank: dailyMeState.rank } }
  });
}

async function refreshDailyAfterGameOver() {
  const me = await fetchDailyMe();
  if (me) dailyMeState = me;
  applyDailyRankToEndgame();
  loadAndRenderLeaderboard(leaderboardRowsList);
}

// Boot: identity first, then the socket (the auth callback reads the token on connect).
// On a sleeping free host, wait for the server first (banner after ~2 s) so identity creation does not fail.
identityPromise = window.RiftServer.waitUntilAwake().then(() => ensurePlayer()).catch(() => false).then((ok) => {
  socket.connect();
  return ok;
});

// ==========================================================================
// How to Play / Guide Modal Handler
// ==========================================================================
function openHowToPlayModal() {
  if (howToPlayModal) {
    howToPlayModal.classList.remove('hidden');
  }
}

function closeHowToPlayModal() {
  if (howToPlayModal) {
    howToPlayModal.classList.add('hidden');
  }
  if (chkDontShowAgain && chkDontShowAgain.checked) {
    try {
      localStorage.setItem('rift_how_to_play_dismissed', 'true');
    } catch {
      // Ignore localStorage restrictions if any
    }
  }
}

if (btnHowToPlay) {
  btnHowToPlay.addEventListener('click', () => {
    openHowToPlayModal();
  });
}

if (btnCloseHowToPlay) {
  btnCloseHowToPlay.addEventListener('click', () => {
    closeHowToPlayModal();
  });
}

// Close when clicking modal backdrop
if (howToPlayModal) {
  howToPlayModal.addEventListener('click', (e) => {
    if (e.target === howToPlayModal) {
      closeHowToPlayModal();
    }
  });
}

// ==========================================================================
// Language Selector Initialization
// ==========================================================================
// CSP-safe replacement for inline onerror handlers (error events do not bubble: use capture)
document.addEventListener('error', (e) => {
  const el = e.target;
  if (el && el.dataset && el.dataset.hideOnError) el.style.display = 'none';
}, true);

const langSelect = document.getElementById('lang-select');
if (langSelect) {
  langSelect.addEventListener('change', (e) => {
    setLanguage(e.target.value);
  });
}

function openSharedResultModal(params) {
  if (!sharedResultModal) return;

  const mode = params.get('mode') || 'duel';
  const isSolo = mode === 'solo' || mode === 'daily_solo';

  if (isSolo) {
    const isDaily = mode === 'daily_solo';
    const score = params.get('score') || '0';
    setText(sharedResultBadge, 'sharedResultModalBadge');
    setText(sharedResultTitle, isDaily ? 'sharedResultDailyTitle' : 'sharedResultSoloTitle');
    setText(sharedResultSubtitle, isDaily ? 'sharedSubDaily' : 'sharedSubSolo');
    if (sharedHeroIcon) sharedHeroIcon.innerText = '👑';
    if (sharedHeroHeadline) {
      setText(sharedHeroHeadline, 'ptsValue', { pts: score });
      sharedHeroHeadline.style.color = '#fde047';
    }
    setText(sharedHeroDetails, 'sharedResultCleared');
    if (sharedResultTags) {
      setTagPills(sharedResultTags, [
        [isDaily ? 'sharedTagDaily' : 'sharedTagSolo'],
        ['sharedTagScore', { score }],
        ['sharedTagHexes']
      ]);
    }
  } else {
    const winner = parseInt(params.get('winner'), 10) || 0;
    const p1 = params.get('p1') || '0';
    const p2 = params.get('p2') || '0';

    setText(sharedResultBadge, 'sharedResultModalBadge');
    setText(sharedResultTitle, 'sharedResultDuelTitle');
    setText(sharedResultSubtitle, 'sharedSubDuel');

    if (winner === 1) {
      if (sharedHeroIcon) sharedHeroIcon.innerText = '🔵';
      if (sharedHeroHeadline) {
        setText(sharedHeroHeadline, 'sharedResultWinnerBlue');
        sharedHeroHeadline.style.color = '#38bdf8';
      }
    } else if (winner === 2) {
      if (sharedHeroIcon) sharedHeroIcon.innerText = '🔴';
      if (sharedHeroHeadline) {
        setText(sharedHeroHeadline, 'sharedResultWinnerRed');
        sharedHeroHeadline.style.color = '#f43f5e';
      }
    } else {
      if (sharedHeroIcon) sharedHeroIcon.innerText = '🤝';
      if (sharedHeroHeadline) {
        setText(sharedHeroHeadline, 'sharedResultDraw');
        sharedHeroHeadline.style.color = '#facc15';
      }
    }

    setText(sharedHeroDetails, 'sharedDuelDetails', { p1, p2 });

    if (sharedResultTags) {
      setTagPills(sharedResultTags, [
        ['sharedTagBlue', { p1 }],
        ['sharedTagRed', { p2 }]
      ]);
    }
  }

  sharedResultModal.classList.remove('hidden');
}

// Tag chips are rebuilt from keys, so a language switch can redraw them (see setLanguage).
function setTagPills(container, tags) {
  container.__tags = tags;
  renderTagPills(container);
}

function renderTagPills(container) {
  container.innerHTML = (container.__tags || [])
    .map(([key, params]) => `<span class="shared-tag-pill">${escapeHtml(tf(key, params))}</span>`)
    .join('');
}

function closeSharedResultModal() {
  if (sharedResultModal) sharedResultModal.classList.add('hidden');
  // If user was viewing shared result on /game or root, reset URL cleanly to main screen
  if (!gameActive && window.location.search.includes('result=1')) {
    history.replaceState({ screenId: 'start-screen' }, '', '/');
    showScreen(startScreen, { updateHistory: false });
  }
}

if (btnCloseSharedResult) {
  btnCloseSharedResult.addEventListener('click', closeSharedResultModal);
}

if (btnSharedPlayNow) {
  btnSharedPlayNow.addEventListener('click', () => {
    closeSharedResultModal();
    if (!gameActive) {
      showScreen(startScreen);
    }
    // Scroll or focus on mode selection
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
}

if (sharedResultModal) {
  sharedResultModal.addEventListener('click', (e) => {
    if (e.target === sharedResultModal) closeSharedResultModal();
  });
}

// Auto-display modal and initialize language when a player arrives at the mode selection screen
window.addEventListener('DOMContentLoaded', () => {
  // Initialize saved or default language
  let savedLang;
  try {
    savedLang = localStorage.getItem('rift_lang') || 'en';
  } catch {
    savedLang = 'en';
  }
  setLanguage(savedLang);
  loadOfficialCriterionNames();

  let dismissed;
  try {
    dismissed = localStorage.getItem('rift_how_to_play_dismissed') === 'true';
  } catch {
    dismissed = false;
  }

  if (dismissed) {
    if (howToPlayModal) howToPlayModal.classList.add('hidden');
    if (chkDontShowAgain) chkDontShowAgain.checked = true;
  } else {
    // Show pop-up explaining how to play
    openHowToPlayModal();
  }

  // Route-based initialization: handles deep links & page changes on refresh
  try {
    const pathname = window.location.pathname;
    const urlParams = new URLSearchParams(window.location.search);
    const modeParam = urlParams.get('mode');
    const roomParam = urlParams.get('room') || urlParams.get('code');

    // 1. Direct Shared Game Result Link
    if (urlParams.get('result') === '1') {
      openSharedResultModal(urlParams);
    }

    // 2. Direct Room Join Link or /room Route
    if (pathname === '/room' && roomParam) {
      // Invite link: the visitor joins an existing room (only the host creates rooms).
      openFriendInviteJoin(roomParam);
    } else if (pathname === '/lobby' || modeParam) {
      const mode = modeParam || 'same_screen';
      openOptionsMenu(mode);
      if (roomParam && mode === 'online_friend') {
        openFriendInviteJoin(roomParam);
      }
    } else if (roomParam) {
      openFriendInviteJoin(roomParam);
    } else {
      // Ensure history state is anchored at root
      if (pathname !== '/' && pathname !== '/index.html') {
        history.replaceState({ screenId: 'start-screen' }, '', '/');
      }
    }
  } catch (err) {
    console.error('Failed to parse URL query params or routes:', err);
  }
});
