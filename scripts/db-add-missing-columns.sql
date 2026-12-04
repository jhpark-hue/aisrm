-- ============================================
-- AI-SRM 도커 환경 누락 컬럼 추가 스크립트
-- ============================================
-- 사용법: cat scripts/db-add-missing-columns.sql | docker exec -i aisrm-app psql -U postgres -d aisrm
-- ============================================

\echo '=========================================='
\echo 'AI-SRM 누락 컬럼 추가 시작'
\echo '=========================================='

-- 1. errors 테이블 - SLA 관련 컬럼 추가
-- ============================================

\echo '1. errors 테이블 SLA 컬럼 추가...'

-- first_response_at 컬럼 추가 (이미 있으면 무시)
DO $$ 
BEGIN 
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'errors' AND column_name = 'first_response_at'
  ) THEN
    ALTER TABLE errors ADD COLUMN first_response_at INTEGER;
    RAISE NOTICE 'Added column: first_response_at';
  ELSE
    RAISE NOTICE 'Column already exists: first_response_at';
  END IF;
END $$;

-- sla_response_status 컬럼 추가
DO $$ 
BEGIN 
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'errors' AND column_name = 'sla_response_status'
  ) THEN
    ALTER TABLE errors ADD COLUMN sla_response_status TEXT DEFAULT 'pending';
    RAISE NOTICE 'Added column: sla_response_status';
  ELSE
    RAISE NOTICE 'Column already exists: sla_response_status';
  END IF;
END $$;

-- sla_resolution_status 컬럼 추가
DO $$ 
BEGIN 
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'errors' AND column_name = 'sla_resolution_status'
  ) THEN
    ALTER TABLE errors ADD COLUMN sla_resolution_status TEXT DEFAULT 'pending';
    RAISE NOTICE 'Added column: sla_resolution_status';
  ELSE
    RAISE NOTICE 'Column already exists: sla_resolution_status';
  END IF;
END $$;

-- sla_response_due 컬럼 추가
DO $$ 
BEGIN 
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'errors' AND column_name = 'sla_response_due'
  ) THEN
    ALTER TABLE errors ADD COLUMN sla_response_due INTEGER;
    RAISE NOTICE 'Added column: sla_response_due';
  ELSE
    RAISE NOTICE 'Column already exists: sla_response_due';
  END IF;
END $$;

-- sla_resolution_due 컬럼 추가
DO $$ 
BEGIN 
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'errors' AND column_name = 'sla_resolution_due'
  ) THEN
    ALTER TABLE errors ADD COLUMN sla_resolution_due INTEGER;
    RAISE NOTICE 'Added column: sla_resolution_due';
  ELSE
    RAISE NOTICE 'Column already exists: sla_resolution_due';
  END IF;
END $$;

-- sla_paused_at 컬럼 추가
DO $$ 
BEGIN 
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'errors' AND column_name = 'sla_paused_at'
  ) THEN
    ALTER TABLE errors ADD COLUMN sla_paused_at INTEGER;
    RAISE NOTICE 'Added column: sla_paused_at';
  ELSE
    RAISE NOTICE 'Column already exists: sla_paused_at';
  END IF;
END $$;

-- sla_pause_reason 컬럼 추가
DO $$ 
BEGIN 
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'errors' AND column_name = 'sla_pause_reason'
  ) THEN
    ALTER TABLE errors ADD COLUMN sla_pause_reason TEXT;
    RAISE NOTICE 'Added column: sla_pause_reason';
  ELSE
    RAISE NOTICE 'Column already exists: sla_pause_reason';
  END IF;
END $$;

-- sla_total_paused_time 컬럼 추가
DO $$ 
BEGIN 
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'errors' AND column_name = 'sla_total_paused_time'
  ) THEN
    ALTER TABLE errors ADD COLUMN sla_total_paused_time INTEGER DEFAULT 0;
    RAISE NOTICE 'Added column: sla_total_paused_time';
  ELSE
    RAISE NOTICE 'Column already exists: sla_total_paused_time';
  END IF;
END $$;

-- 2. SLA 관련 인덱스 추가
-- ============================================

\echo '2. SLA 인덱스 추가...'

-- idx_errors_sla_response_status 인덱스
DO $$ 
BEGIN 
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes 
    WHERE indexname = 'idx_errors_sla_response_status'
  ) THEN
    CREATE INDEX idx_errors_sla_response_status ON errors(sla_response_status);
    RAISE NOTICE 'Created index: idx_errors_sla_response_status';
  ELSE
    RAISE NOTICE 'Index already exists: idx_errors_sla_response_status';
  END IF;
END $$;

-- idx_errors_sla_resolution_status 인덱스
DO $$ 
BEGIN 
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes 
    WHERE indexname = 'idx_errors_sla_resolution_status'
  ) THEN
    CREATE INDEX idx_errors_sla_resolution_status ON errors(sla_resolution_status);
    RAISE NOTICE 'Created index: idx_errors_sla_resolution_status';
  ELSE
    RAISE NOTICE 'Index already exists: idx_errors_sla_resolution_status';
  END IF;
END $$;

-- idx_errors_sla_response_due 인덱스
DO $$ 
BEGIN 
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes 
    WHERE indexname = 'idx_errors_sla_response_due'
  ) THEN
    CREATE INDEX idx_errors_sla_response_due ON errors(sla_response_due);
    RAISE NOTICE 'Created index: idx_errors_sla_response_due';
  ELSE
    RAISE NOTICE 'Index already exists: idx_errors_sla_response_due';
  END IF;
END $$;

-- idx_errors_sla_resolution_due 인덱스
DO $$ 
BEGIN 
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes 
    WHERE indexname = 'idx_errors_sla_resolution_due'
  ) THEN
    CREATE INDEX idx_errors_sla_resolution_due ON errors(sla_resolution_due);
    RAISE NOTICE 'Created index: idx_errors_sla_resolution_due';
  ELSE
    RAISE NOTICE 'Index already exists: idx_errors_sla_resolution_due';
  END IF;
END $$;

-- idx_errors_priority_sla_response 복합 인덱스
DO $$ 
BEGIN 
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes 
    WHERE indexname = 'idx_errors_priority_sla_response'
  ) THEN
    CREATE INDEX idx_errors_priority_sla_response ON errors(priority, sla_response_status);
    RAISE NOTICE 'Created index: idx_errors_priority_sla_response';
  ELSE
    RAISE NOTICE 'Index already exists: idx_errors_priority_sla_response';
  END IF;
END $$;

-- idx_errors_priority_sla_resolution 복합 인덱스
DO $$ 
BEGIN 
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes 
    WHERE indexname = 'idx_errors_priority_sla_resolution'
  ) THEN
    CREATE INDEX idx_errors_priority_sla_resolution ON errors(priority, sla_resolution_status);
    RAISE NOTICE 'Created index: idx_errors_priority_sla_resolution';
  ELSE
    RAISE NOTICE 'Index already exists: idx_errors_priority_sla_resolution';
  END IF;
END $$;

-- 3. 컬럼 확인
-- ============================================

\echo ''
\echo '3. 추가된 컬럼 확인...'
\echo ''

SELECT 
  column_name,
  data_type,
  column_default,
  is_nullable
FROM information_schema.columns 
WHERE table_name = 'errors' 
  AND column_name IN (
    'first_response_at',
    'sla_response_status',
    'sla_resolution_status',
    'sla_response_due',
    'sla_resolution_due',
    'sla_paused_at',
    'sla_pause_reason',
    'sla_total_paused_time'
  )
ORDER BY column_name;

\echo ''
\echo '=========================================='
\echo '✓ 누락 컬럼 추가 완료!'
\echo '=========================================='
\echo ''
\echo '추가된 컬럼:'
\echo '  - first_response_at (INTEGER)'
\echo '  - sla_response_status (TEXT)'
\echo '  - sla_resolution_status (TEXT)'
\echo '  - sla_response_due (INTEGER)'
\echo '  - sla_resolution_due (INTEGER)'
\echo '  - sla_paused_at (INTEGER)'
\echo '  - sla_pause_reason (TEXT)'
\echo '  - sla_total_paused_time (INTEGER)'
\echo ''
\echo '추가된 인덱스: 6개'
\echo '=========================================='
