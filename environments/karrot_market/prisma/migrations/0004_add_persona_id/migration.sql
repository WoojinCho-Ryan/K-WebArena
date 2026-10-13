-- Add personaId column to Product
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "personaId" TEXT;
