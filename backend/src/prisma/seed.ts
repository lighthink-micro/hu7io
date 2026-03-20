import { PrismaClient, Rarity, RewardType, BattlePassTrack, CardSourceType, FantasySlotType } from '@prisma/client';
import bcrypt from 'bcrypt';
import { nanoid } from 'nanoid';

const prisma = new PrismaClient();

async function upsertById(model: any, where: object, data: object) {
  const existing = await model.findFirst({ where });
  if (existing) return existing;
  return model.create({ data });
}

async function main() {
  console.log('Seeding...');

  await prisma.siteSetting.upsert({ where: { key: 'site_name' }, update: {}, create: { key: 'site_name', value: 'EsportCards' } });
  await prisma.siteSetting.upsert({ where: { key: 'maintenance_mode' }, update: {}, create: { key: 'maintenance_mode', value: false } });
  await prisma.siteSetting.upsert({ where: { key: 'homepage_banner' }, update: {}, create: { key: 'homepage_banner', value: { text: 'Saison 1 en cours!', active: true } } });

  const playerData = [
    { playerName: 'ZephyrX',     teamName: 'Team Nexus',   game: 'CS2',      role: 'AWPer',      rarity: Rarity.LEGENDARY, season: 'S1', statsJson: { aim: 95, clutch: 92 } },
    { playerName: 'ShadowByte',  teamName: 'Team Nexus',   game: 'CS2',      role: 'Entry',      rarity: Rarity.EPIC,      season: 'S1', statsJson: { aim: 88, aggression: 95 } },
    { playerName: 'IronLogic',   teamName: 'Frost Esport', game: 'CS2',      role: 'IGL',        rarity: Rarity.RARE,      season: 'S1', statsJson: { aim: 80, leadership: 96 } },
    { playerName: 'VoltStrike',  teamName: 'Frost Esport', game: 'CS2',      role: 'Rifler',     rarity: Rarity.COMMON,    season: 'S1', statsJson: { aim: 82 } },
    { playerName: 'NeonFlash',   teamName: 'Axion Squad',  game: 'CS2',      role: 'Support',    rarity: Rarity.COMMON,    season: 'S1', statsJson: { aim: 75, support: 92 } },
    { playerName: 'VenomStrike', teamName: 'Void Gaming',  game: 'CS2',      role: 'Entry',      rarity: Rarity.MYTHIC,    season: 'S1', statsJson: { aim: 98, clutch: 96 } },
    { playerName: 'MidnightAce', teamName: 'Team Nexus',   game: 'Valorant', role: 'Duelist',    rarity: Rarity.EPIC,      season: 'S1', statsJson: { aim: 92 } },
    { playerName: 'QuantumRift', teamName: 'Frost Esport', game: 'Valorant', role: 'Controller', rarity: Rarity.RARE,      season: 'S1', statsJson: { utility: 96 } },
    { playerName: 'BlazeRunner', teamName: 'Void Gaming',  game: 'Valorant', role: 'Duelist',    rarity: Rarity.LEGENDARY, season: 'S1', statsJson: { aim: 94 } },
    { playerName: 'GhostAgent',  teamName: 'Void Gaming',  game: 'Valorant', role: 'Sentinel',   rarity: Rarity.COMMON,    season: 'S1', statsJson: { aim: 76 } },
    { playerName: 'CipherX',     teamName: 'Axion Squad',  game: 'Valorant', role: 'Sentinel',   rarity: Rarity.RARE,      season: 'S1', statsJson: { utility: 88 } },
    { playerName: 'KrakenTop',   teamName: 'Team Nexus',   game: 'LoL',      role: 'Top',        rarity: Rarity.RARE,      season: 'S1', statsJson: { mechanics: 88 } },
    { playerName: 'WarlockJG',   teamName: 'Frost Esport', game: 'LoL',      role: 'Jungle',     rarity: Rarity.EPIC,      season: 'S1', statsJson: { mechanics: 90, vision: 94 } },
    { playerName: 'PhoenixMid',  teamName: 'Axion Squad',  game: 'LoL',      role: 'Mid',        rarity: Rarity.LEGENDARY, season: 'S1', statsJson: { mechanics: 96 } },
    { playerName: 'SilverMark',  teamName: 'Void Gaming',  game: 'LoL',      role: 'Bot',        rarity: Rarity.COMMON,    season: 'S1', statsJson: { mechanics: 82 } },
    { playerName: 'LunarSupport',teamName: 'Team Nexus',   game: 'LoL',      role: 'Support',    rarity: Rarity.RARE,      season: 'S1', statsJson: { support: 94 } },
    { playerName: 'TitanShield', teamName: 'Frost Esport', game: 'LoL',      role: 'Top',        rarity: Rarity.EPIC,      season: 'S1', statsJson: { tanking: 96 } },
    { playerName: 'StormCaller', teamName: 'Axion Squad',  game: 'LoL',      role: 'Mid',        rarity: Rarity.COMMON,    season: 'S1', statsJson: { mechanics: 78 } },
    { playerName: 'ArcticPeak',  teamName: 'Axion Squad',  game: 'CS2',      role: 'Lurker',     rarity: Rarity.RARE,      season: 'S1', statsJson: { positioning: 94 } },
    { playerName: 'Flashpoint',  teamName: 'Frost Esport', game: 'Valorant', role: 'Initiator',  rarity: Rarity.COMMON,    season: 'S1', statsJson: { utility: 90 } },
  ];

  const cards = [];
  for (const p of playerData) {
    let card = await prisma.card.findFirst({ where: { playerName: p.playerName, season: p.season } });
    if (!card) card = await prisma.card.create({ data: p });
    cards.push(card);
  }
  console.log(cards.length + ' cards ready');

  const packData = [
    { name: 'Pack Starter',   packType: 'starter',   priceDiamonds: 0,    cardCount: 3, rarityDistributionJson: { COMMON: 650, RARE: 300, EPIC: 48, LEGENDARY: 2, MYTHIC: 0 } },
    { name: 'Pack Pro',       packType: 'pro',       priceDiamonds: 500,  cardCount: 5, rarityDistributionJson: { COMMON: 450, RARE: 350, EPIC: 150, LEGENDARY: 45, MYTHIC: 5 } },
    { name: 'Pack Elite',     packType: 'elite',     priceDiamonds: 1200, cardCount: 5, rarityDistributionJson: { COMMON: 250, RARE: 300, EPIC: 250, LEGENDARY: 160, MYTHIC: 40 } },
    { name: 'Pack Collector', packType: 'collector', priceDiamonds: 3000, cardCount: 7, rarityDistributionJson: { COMMON: 100, RARE: 200, EPIC: 300, LEGENDARY: 280, MYTHIC: 120 } },
  ];

  const packs = [];
  for (const p of packData) {
    let pack = await prisma.pack.findFirst({ where: { packType: p.packType } });
    if (!pack) pack = await prisma.pack.create({ data: p });
    packs.push(pack);
    for (const card of cards) {
      const w = card.rarity === 'COMMON' ? 10 : card.rarity === 'RARE' ? 7 : card.rarity === 'EPIC' ? 4 : card.rarity === 'LEGENDARY' ? 2 : 1;
      await prisma.packCardPool.upsert({ where: { packId_cardId: { packId: pack.id, cardId: card.id } }, update: {}, create: { packId: pack.id, cardId: card.id, weight: w } });
    }
  }
  console.log(packs.length + ' packs ready');

  const adminHash = await bcrypt.hash('Admin@1234!', 12);
  let admin = await prisma.user.findUnique({ where: { email: 'admin@esportcards.gg' } });
  if (!admin) {
    admin = await prisma.user.create({ data: { email: 'admin@esportcards.gg', username: 'Admin', passwordHash: adminHash, role: 'ADMIN', emailVerified: true, diamondsBalance: 99999, xp: 50000, level: 100,
      referralCode: { create: { code: 'ADMIN-9999' } }, loginStreak: { create: { currentStreak: 0, longestStreak: 0 } } } });
  }

  const demoHash = await bcrypt.hash('demo123', 12);
  let demo = await prisma.user.findUnique({ where: { email: 'demo@esportcards.gg' } });
  if (!demo) {
    demo = await prisma.user.create({ data: { email: 'demo@esportcards.gg', username: 'Alexandre', passwordHash: demoHash, emailVerified: true, diamondsBalance: 1250, xp: 3500, level: 8,
      referralCode: { create: { code: 'ALEX-9999' } }, loginStreak: { create: { currentStreak: 4, longestStreak: 7, lastClaimDate: '2026-03-12' } } } });
    for (let i = 0; i < 20; i++) {
      const card = cards[i % cards.length];
      await prisma.userCard.create({ data: { userId: demo.id, cardId: card.id, serialNumber: '#DEMO' + String(i).padStart(4,'0'), sourceType: 'REWARD' } });
    }
    for (const pack of packs) {
      await prisma.userPack.create({ data: { userId: demo.id, packId: pack.id, quantity: 2 } });
    }
  }

  const extras = [
    { username: 'NovaStar',  email: 'nova@demo.gg',    level: 12, xp: 5800,  diamonds: 2340  },
    { username: 'BladeX',    email: 'blade@demo.gg',   level: 6,  xp: 2300,  diamonds: 890   },
    { username: 'CryptoKid', email: 'crypto@demo.gg',  level: 19, xp: 9200,  diamonds: 5100  },
    { username: 'ZetaCore',  email: 'zeta@demo.gg',    level: 35, xp: 17000, diamonds: 12000 },
    { username: 'PharaohGG', email: 'pharaoh@demo.gg', level: 4,  xp: 1500,  diamonds: 600   },
  ];
  const h2 = await bcrypt.hash('demo123', 12);
  for (const u of extras) {
    if (!(await prisma.user.findUnique({ where: { email: u.email } }))) {
      const code = u.username.toUpperCase().slice(0,4) + '-' + nanoid(4).toUpperCase();
      await prisma.user.create({ data: { email: u.email, username: u.username, passwordHash: h2, emailVerified: true, level: u.level, xp: u.xp, diamondsBalance: u.diamonds,
        referralCode: { create: { code } }, loginStreak: { create: { currentStreak: 1, longestStreak: 3 } } } });
    }
  }

  const questData = [
    { code: 'DAILY_LOGIN',  name: 'Connexion du Jour',    description: 'Se connecter', goalAmount: 1, progressKey: 'LOGIN',      rewardType: 'DIAMONDS' as RewardType, rewardAmount: 50,  rewardXp: 30,  sortOrder: 1 },
    { code: 'OPEN_PACK_1',  name: 'Ouvrir un Pack',       description: 'Ouvre 1 pack', goalAmount: 1, progressKey: 'OPEN_PACK',  rewardType: 'DIAMONDS' as RewardType, rewardAmount: 100, rewardXp: 60,  sortOrder: 2 },
    { code: 'OPEN_PACK_3',  name: 'Triple Pack',          description: 'Ouvre 3 packs',goalAmount: 3, progressKey: 'OPEN_PACK',  rewardType: 'DIAMONDS' as RewardType, rewardAmount: 200, rewardXp: 120, sortOrder: 3 },
    { code: 'PLAY_MATCH_1', name: 'Premier Combat',       description: 'Joue un match',goalAmount: 1, progressKey: 'PLAY_MATCH', rewardType: 'DIAMONDS' as RewardType, rewardAmount: 80,  rewardXp: 50,  sortOrder: 4 },
    { code: 'WIN_MATCH_3',  name: '3 Victoires',          description: 'Gagne 3 fois', goalAmount: 3, progressKey: 'WIN_MATCH',  rewardType: 'DIAMONDS' as RewardType, rewardAmount: 250, rewardXp: 150, sortOrder: 5 },
    { code: 'WHEEL_SPIN',   name: 'Tour de Roue',         description: 'Tourne la roue',goalAmount:1, progressKey: 'WHEEL_SPIN', rewardType: 'DIAMONDS' as RewardType, rewardAmount: 50,  rewardXp: 40,  sortOrder: 6 },
    { code: 'PLAY_PVP_1',   name: 'Duel PvP',             description: 'Joue un PvP',  goalAmount: 1, progressKey: 'PLAY_PVP',   rewardType: 'DIAMONDS' as RewardType, rewardAmount: 120, rewardXp: 80,  sortOrder: 7 },
  ];
  for (const q of questData) {
    await prisma.dailyQuest.upsert({ where: { code: q.code }, update: {}, create: q });
  }

  const achievementData = [
    { code: 'FIRST_PACK',  name: 'Premier Pack',     description: 'Ouvre ton 1er pack',   icon: '📦', rewardType: 'DIAMONDS' as RewardType, rewardAmount: 100,  rewardXp: 50,  sortOrder: 1 },
    { code: 'PACK_5',      name: 'Collectionneur',   description: 'Ouvre 5 packs',         icon: '🎁', rewardType: 'DIAMONDS' as RewardType, rewardAmount: 200,  rewardXp: 100, sortOrder: 2 },
    { code: 'PACK_20',     name: 'Accro aux Packs',  description: 'Ouvre 20 packs',        icon: '🔥', rewardType: 'DIAMONDS' as RewardType, rewardAmount: 500,  rewardXp: 200, sortOrder: 3 },
    { code: 'FIRST_MATCH', name: 'Première Bataille',description: 'Joue ton 1er match',    icon: '⚔️', rewardType: 'DIAMONDS' as RewardType, rewardAmount: 100,  rewardXp: 50,  sortOrder: 4 },
    { code: 'PVP_WIN_5',   name: '5 Victoires PvP',  description: 'Remporte 5 matchs PvP', icon: '🏆', rewardType: 'DIAMONDS' as RewardType, rewardAmount: 300,  rewardXp: 150, sortOrder: 5 },
    { code: 'PVP_WIN_20',  name: 'Conquérant',       description: '20 victoires PvP',      icon: '👑', rewardType: 'DIAMONDS' as RewardType, rewardAmount: 700,  rewardXp: 300, sortOrder: 6 },
    { code: 'REFERRAL_1',  name: 'Ambassadeur',      description: 'Invite 1 ami',          icon: '👥', rewardType: 'DIAMONDS' as RewardType, rewardAmount: 200,  rewardXp: 100, sortOrder: 7 },
    { code: 'REFERRAL_5',  name: 'Recruteur',        description: 'Invite 5 amis',         icon: '🌐', rewardType: 'DIAMONDS' as RewardType, rewardAmount: 500,  rewardXp: 250, sortOrder: 8 },
    { code: 'LEVEL_5',     name: 'Niveau 5',         description: 'Atteins le niveau 5',   icon: '⭐', rewardType: 'DIAMONDS' as RewardType, rewardAmount: 300,  rewardXp: 200, sortOrder: 9 },
    { code: 'LEVEL_10',    name: 'Elite',            description: 'Atteins le niveau 10',  icon: '💎', rewardType: 'DIAMONDS' as RewardType, rewardAmount: 600,  rewardXp: 400, sortOrder: 10 },
    { code: 'STREAK_7',    name: '7 Jours Streak',   description: 'Streak 7 jours',        icon: '🔥', rewardType: 'DIAMONDS' as RewardType, rewardAmount: 500,  rewardXp: 300, sortOrder: 11 },
    { code: 'CARDS_20',    name: 'Inventaire Garni', description: 'Possede 20 cartes',     icon: '🃏', rewardType: 'DIAMONDS' as RewardType, rewardAmount: 200,  rewardXp: 150, sortOrder: 12 },
    { code: 'WHEEL_FIRST', name: 'Chanceux',         description: 'Tourne la roue 1 fois', icon: '🎡', rewardType: 'DIAMONDS' as RewardType, rewardAmount: 50,   rewardXp: 50,  sortOrder: 13 },
    { code: 'QUESTS_50',   name: 'Assidu',           description: 'Complete 50 quetes',    icon: '📋', rewardType: 'DIAMONDS' as RewardType, rewardAmount: 1000, rewardXp: 500, sortOrder: 14 },
  ];
  for (const a of achievementData) {
    await prisma.achievement.upsert({ where: { code: a.code }, update: {}, create: a });
  }

  await prisma.battlePassSeason.updateMany({ data: { isActive: false } });
  let season = await prisma.battlePassSeason.findFirst({ where: { name: 'Saison 1' } });
  if (!season) {
    season = await prisma.battlePassSeason.create({ data: { name: 'Saison 1', startsAt: new Date('2026-01-01'), endsAt: new Date('2026-06-30'), isActive: true } });
    for (let level = 1; level <= 50; level++) {
      const free = level % 10 === 0 ? { type: 'PACK' as RewardType, amount: 1, label: 'Pack Pro', emoji: '📦' }
        : level % 5 === 0 ? { type: 'DIAMONDS' as RewardType, amount: 150, label: '150 Diamonds', emoji: '💎' }
        : { type: 'XP' as RewardType, amount: 50, label: '+50 XP', emoji: '⚡' };
      const prem = level % 5 === 0 ? { type: 'PACK' as RewardType, amount: 1, label: level >= 40 ? 'Pack Elite' : level >= 20 ? 'Pack Pro' : 'Pack Starter', emoji: '📦' }
        : { type: 'DIAMONDS' as RewardType, amount: 100, label: '100 Diamonds', emoji: '💎' };
      await prisma.battlePassReward.create({ data: { seasonId: season.id, level, trackType: 'FREE',    rewardType: free.type,  rewardAmount: free.amount,  label: free.label,  emoji: free.emoji } });
      await prisma.battlePassReward.create({ data: { seasonId: season.id, level, trackType: 'PREMIUM', rewardType: prem.type,  rewardAmount: prem.amount,  label: prem.label,  emoji: prem.emoji } });
    }
  }

  const demoCards = await prisma.userCard.findMany({ where: { userId: demo.id }, take: 7 });
  if (demoCards.length >= 3) {
    const t = await prisma.fantasyTeam.findFirst({ where: { userId: demo.id } });
    if (!t) {
      const team = await prisma.fantasyTeam.create({ data: { userId: demo.id, name: 'Equipe Principale', presetIndex: 0 } });
      const types = ['CAPTAIN','PLAYER','PLAYER','PLAYER','COACH','MANAGER','CONTENT_CREATOR'] as FantasySlotType[];
      for (let i = 0; i < Math.min(demoCards.length, 7); i++) {
        await prisma.fantasyTeamSlot.create({ data: { fantasyTeamId: team.id, userCardId: demoCards[i].id, slotType: types[i] ?? 'PLAYER', slotIndex: i } });
      }
    }
  }

  const ucList = await prisma.userCard.findMany({ where: { userId: demo.id }, take: 2 });
  for (const uc of ucList) {
    const existing = await prisma.marketplaceListing.findFirst({ where: { userCardId: uc.id, status: 'ACTIVE' } });
    if (!existing) await prisma.marketplaceListing.create({ data: { sellerId: demo.id, userCardId: uc.id, priceDiamonds: 500 } });
  }

  console.log('\nSeed done!');
  console.log('Admin: admin@esportcards.gg / Admin@1234!');
  console.log('Demo:  demo@esportcards.gg / demo123');
}

main().catch(e => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
