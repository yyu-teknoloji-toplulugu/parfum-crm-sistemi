-- D&P Perfumum CRM — PostgreSQL 17 Eklenti Kurulumu
-- Kısmi telefon, Türkçe karakter duyarsız isim ve D&P parfüm kodu aramaları için (<10ms)

CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS unaccent;
CREATE EXTENSION IF NOT EXISTS pgcrypto;
