import { PrismaClient } from '@prisma/client';
import logger from './logger';

const prisma: PrismaClient = new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['query', 'info', 'warn', 'error'] : ['error'],
});

export const connectDB = async (): Promise<void> => {
  try {
    // Test the connection
    await prisma.$connect();

    // Test with a simple query
    await prisma.$queryRaw`SELECT 1`;

    logger.info('✅ Database connected successfully (PostgreSQL with Prisma)');
  } catch (error) {
    logger.error('❌ Database connection error:', error);
    throw error;
  }
};

export const getDB = (): PrismaClient => {
  return prisma;
};

export const closeDB = async (): Promise<void> => {
  await prisma.$disconnect();
  logger.info('✅ Database connection closed');
};

// Export the prisma client directly for use in routes
export { prisma };
