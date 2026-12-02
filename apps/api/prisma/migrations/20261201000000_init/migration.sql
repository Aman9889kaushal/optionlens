-- Initial schema for OptionLens (PostgreSQL).
-- Matches apps/api/prisma/schema.prisma.

CREATE TYPE "OptionType" AS ENUM ('CE', 'PE');
CREATE TYPE "TradeAction" AS ENUM ('BUY', 'SELL');

CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Strategy" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "spot" DOUBLE PRECISION NOT NULL,
    "lotSize" INTEGER NOT NULL,
    "snapshotId" TEXT,
    "snapshotTime" TIMESTAMP(3) NOT NULL,
    "expiry" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Strategy_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "StrategyLeg" (
    "id" TEXT NOT NULL,
    "strategyId" TEXT NOT NULL,
    "strike" DOUBLE PRECISION NOT NULL,
    "type" "OptionType" NOT NULL,
    "action" "TradeAction" NOT NULL,
    "lots" INTEGER NOT NULL,
    "ltp" DOUBLE PRECISION NOT NULL,
    CONSTRAINT "StrategyLeg_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
CREATE INDEX "Strategy_userId_idx" ON "Strategy"("userId");

ALTER TABLE "Strategy" ADD CONSTRAINT "Strategy_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "StrategyLeg" ADD CONSTRAINT "StrategyLeg_strategyId_fkey"
    FOREIGN KEY ("strategyId") REFERENCES "Strategy"("id") ON DELETE CASCADE ON UPDATE CASCADE;
