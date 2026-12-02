-- =============================================================================
-- Migration: 007_clinics_multi_lines_and_affiliations.sql
-- Purpose:   Add BEAUTY_CLINIC business type, multi-line service_line_slugs
--            support on businesses, and two-way business_specialist_affiliations
--            table with settlement mode & public visibility controls.
-- Depends:   004_services_and_specialists.sql
-- Transactional: YES
-- =============================================================================

-- ۱. افزودن نوع BEAUTY_CLINIC به قید نوع کسب‌وکار
ALTER TABLE businesses
  DROP CONSTRAINT IF EXISTS chk_businesses_type_valid;

ALTER TABLE businesses
  ADD CONSTRAINT chk_businesses_type_valid CHECK (
    type IN (
      'WOMEN_SALON',
      'MEN_BARBERSHOP',
      'BEAUTY_CLINIC',
      'INDEPENDENT_SPECIALIST'
    )
  );

-- ۲. افزودن لیست لاین‌های خدماتی فعال (چندلاین هم‌زمان برای سالن‌ها و کلینیک‌ها)
ALTER TABLE businesses
  ADD COLUMN IF NOT EXISTS service_line_slugs TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

ALTER TABLE businesses
  ADD COLUMN IF NOT EXISTS medical_license_number VARCHAR(80) NULL;

-- ۳. جدول همکاری دوطرفه بین سالن/کلینیک میزبان و متخصصان دارای پنل مستقل
CREATE TABLE IF NOT EXISTS business_specialist_affiliations (
  id                        UUID         PRIMARY KEY DEFAULT gen_random_uuid(),
  host_business_id          UUID         NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  specialist_business_id    UUID         NULL REFERENCES businesses(id) ON DELETE SET NULL,
  specialist_name           VARCHAR(140) NOT NULL DEFAULT '',
  specialist_phone          VARCHAR(20)  NOT NULL,
  role_title                VARCHAR(140) NOT NULL DEFAULT '',
  status                    VARCHAR(32)  NOT NULL DEFAULT 'INVITED_BY_HOST',
  initiated_by              VARCHAR(16)  NOT NULL DEFAULT 'HOST',
  settlement_mode           VARCHAR(32)  NOT NULL DEFAULT 'INDEPENDENT_PAYOUT',
  commission_percent        SMALLINT     NOT NULL DEFAULT 0,
  allowed_category_slugs    TEXT[]       NOT NULL DEFAULT ARRAY[]::TEXT[],
  show_affiliation_publicly BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at_jalali         VARCHAR(32)  NOT NULL DEFAULT '',
  created_at                TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at                TIMESTAMPTZ  NOT NULL DEFAULT NOW(),

  CONSTRAINT chk_affiliation_status_valid CHECK (
    status IN (
      'INVITED_BY_HOST',
      'REQUESTED_BY_SPECIALIST',
      'ACTIVE',
      'PAUSED',
      'DECLINED'
    )
  ),
  CONSTRAINT chk_affiliation_initiator_valid CHECK (
    initiated_by IN ('HOST', 'SPECIALIST')
  ),
  CONSTRAINT chk_affiliation_settlement_mode_valid CHECK (
    settlement_mode IN ('INDEPENDENT_PAYOUT', 'HOST_SALON_PAYOUT')
  ),
  CONSTRAINT chk_affiliation_commission_bounds CHECK (
    commission_percent >= 0 AND commission_percent <= 100
  ),
  CONSTRAINT uq_affiliation_host_phone UNIQUE (host_business_id, specialist_phone)
);

CREATE INDEX IF NOT EXISTS idx_affiliations_host_status
  ON business_specialist_affiliations (host_business_id, status);

CREATE INDEX IF NOT EXISTS idx_affiliations_specialist_business
  ON business_specialist_affiliations (specialist_business_id, status);

CREATE INDEX IF NOT EXISTS idx_affiliations_specialist_phone
  ON business_specialist_affiliations (specialist_phone, status);

DROP TRIGGER IF EXISTS trg_affiliations_updated_at ON business_specialist_affiliations;
CREATE TRIGGER trg_affiliations_updated_at
BEFORE UPDATE ON business_specialist_affiliations
FOR EACH ROW
EXECUTE FUNCTION set_updated_at_timestamp();
