-- TownPost에 likes(하트 수) 컬럼 추가
ALTER TABLE "TownPost" ADD COLUMN IF NOT EXISTS "likes" INTEGER NOT NULL DEFAULT 0;

-- TownComment에 parentId(대댓글) 컬럼 추가
ALTER TABLE "TownComment" ADD COLUMN IF NOT EXISTS "parentId" TEXT;

-- 대댓글 외래키 제약조건
ALTER TABLE "TownComment" ADD CONSTRAINT "TownComment_parentId_fkey"
  FOREIGN KEY ("parentId") REFERENCES "TownComment"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;
