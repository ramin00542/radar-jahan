-- CreateTable
CREATE TABLE "news_articles" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "url" TEXT NOT NULL,
    "image_url" TEXT,
    "source" TEXT NOT NULL,
    "source_id" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "language" TEXT NOT NULL DEFAULT 'en',
    "country" TEXT,
    "published_at" DATETIME NOT NULL,
    "fetched_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "news_sources" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "language" TEXT NOT NULL DEFAULT 'en',
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "last_fetched_at" DATETIME,
    "last_status" TEXT,
    "last_count" INTEGER DEFAULT 0
);

-- CreateTable
CREATE TABLE "telegram_channels" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "language" TEXT NOT NULL DEFAULT 'fa',
    "country" TEXT NOT NULL DEFAULT 'iran',
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "addedBy" TEXT NOT NULL DEFAULT 'seed',
    "subs" TEXT,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_fetched_at" DATETIME,
    "last_status" TEXT,
    "last_count" INTEGER DEFAULT 0
);

-- CreateTable
CREATE TABLE "calendar_events" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "calendar" TEXT NOT NULL,
    "year" INTEGER,
    "month" INTEGER NOT NULL,
    "day" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "title_en" TEXT,
    "description" TEXT,
    "type" TEXT NOT NULL,
    "region" TEXT NOT NULL DEFAULT 'جهانی',
    "emoji" TEXT,
    "origin" TEXT NOT NULL DEFAULT 'seed',
    "source_ref" TEXT,
    "iso_date" TEXT,
    "categories" TEXT,
    "source_url" TEXT,
    "reliability" TEXT,
    "is_holiday" BOOLEAN,
    "rule" TEXT
);

-- CreateTable
CREATE TABLE "on_this_day_cache" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "month" INTEGER NOT NULL,
    "day" INTEGER NOT NULL,
    "lang" TEXT NOT NULL DEFAULT 'en',
    "data" TEXT NOT NULL,
    "fetched_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "translation_cache" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "hash" TEXT NOT NULL,
    "src" TEXT NOT NULL,
    "fa" TEXT NOT NULL,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "bookmarks" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "article_id" INTEGER NOT NULL,
    "created_at" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "bookmarks_article_id_fkey" FOREIGN KEY ("article_id") REFERENCES "news_articles" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "meta" (
    "key" TEXT NOT NULL PRIMARY KEY,
    "value" TEXT NOT NULL
);

-- CreateIndex
CREATE UNIQUE INDEX "news_articles_url_key" ON "news_articles"("url");

-- CreateIndex
CREATE INDEX "news_articles_category_idx" ON "news_articles"("category");

-- CreateIndex
CREATE INDEX "news_articles_published_at_idx" ON "news_articles"("published_at");

-- CreateIndex
CREATE INDEX "news_articles_category_published_at_idx" ON "news_articles"("category", "published_at");

-- CreateIndex
CREATE INDEX "news_articles_fetched_at_idx" ON "news_articles"("fetched_at");

-- CreateIndex
CREATE INDEX "calendar_events_calendar_month_day_idx" ON "calendar_events"("calendar", "month", "day");

-- CreateIndex
CREATE INDEX "calendar_events_iso_date_idx" ON "calendar_events"("iso_date");

-- CreateIndex
CREATE UNIQUE INDEX "calendar_events_origin_iso_date_title_key" ON "calendar_events"("origin", "iso_date", "title");

-- CreateIndex
CREATE UNIQUE INDEX "on_this_day_cache_month_day_lang_key" ON "on_this_day_cache"("month", "day", "lang");

-- CreateIndex
CREATE UNIQUE INDEX "translation_cache_hash_key" ON "translation_cache"("hash");

