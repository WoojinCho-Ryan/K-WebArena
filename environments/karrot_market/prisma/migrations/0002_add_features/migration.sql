-- Add negotiable column to Product
ALTER TABLE "Product" ADD COLUMN "negotiable" BOOLEAN NOT NULL DEFAULT false;

-- Add type and imageUrl columns to Message
ALTER TABLE "Message" ADD COLUMN "type" TEXT NOT NULL DEFAULT 'text';
ALTER TABLE "Message" ADD COLUMN "imageUrl" TEXT;
