// Global test setup — mock Prisma and environment
process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/test_db';
process.env.JWT_SECRET = 'test_secret_at_least_32_characters_long_!';
process.env.JWT_EXPIRES_IN = '1h';
process.env.BCRYPT_SALT_ROUNDS = '1'; // fast for tests
process.env.NODE_ENV = 'test';
process.env.WHEEL_FREE_COOLDOWN_HOURS = '6';
process.env.WHEEL_SPIN_COST_DIAMONDS = '100';
process.env.RATE_LIMIT_WINDOW_MS = '900000';
process.env.RATE_LIMIT_MAX = '100';
process.env.PORT = '3001';
process.env.APP_URL = 'http://localhost:3001';
