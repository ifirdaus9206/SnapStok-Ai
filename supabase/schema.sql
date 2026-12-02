-- ============================================================================
-- SnapStok AI v4 — Supabase PostgreSQL Schema
-- Merangkumi:
--   1. Log Masuk Kedai (Multi-tenant stores)
--   2. AI Scan Resit + AI Gatekeeper + Anti-Resit Berganda (hash + fingerprint)
--   3. Penukar Karton ke Unit Runcit & Pengesan Tarikh Luput (inventory_items)
--   4. Digital Buku 555 + Rekod Bayaran Hutang (buku555_entries, buku555_payments)
--   5. Pembayaran FPX ToyyibPay + Webhook (payment_transactions)
--   6. Langganan Rolling 30 Hari + 3 Hari Tempoh Ehsan + Auto-Reset Kuota ke 0
--      + Kosongkan Data Demo (RPC functions)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. STORES (Akaun Kedai & Status Langganan Rolling 30 Hari + 3 Hari Ehsan)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.stores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  store_name TEXT NOT NULL,
  owner_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  address TEXT DEFAULT '',
  plan_tier TEXT NOT NULL DEFAULT 'free' CHECK (plan_tier IN ('free', 'asas', 'pro', 'bisnes')),
  subscription_status TEXT NOT NULL DEFAULT 'active' CHECK (subscription_status IN ('active', 'grace', 'expired')),
  subscription_started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  subscription_ends_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '30 days'),
  grace_ends_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '33 days'),
  scan_quota_limit INTEGER NOT NULL DEFAULT 15,
  scans_used INTEGER NOT NULL DEFAULT 0,
  quota_reset_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  demo_cleared BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_stores_owner_user ON public.stores(owner_user_id);
CREATE INDEX IF NOT EXISTS idx_stores_email ON public.stores(email);

-- ----------------------------------------------------------------------------
-- 2. RECEIPTS (AI Scan Resit + Gatekeeper + Anti-Resit Berganda)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.receipts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  supplier_name TEXT NOT NULL DEFAULT 'Pembekal Tidak Dikenali',
  receipt_no TEXT DEFAULT '',
  receipt_date DATE DEFAULT CURRENT_DATE,
  total_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  image_hash TEXT NOT NULL,
  receipt_fingerprint TEXT NOT NULL,
  gatekeeper_status TEXT NOT NULL DEFAULT 'approved' CHECK (gatekeeper_status IN ('approved', 'rejected_non_receipt', 'rejected_blurry', 'rejected_duplicate')),
  gatekeeper_reason TEXT DEFAULT '',
  quota_deducted BOOLEAN NOT NULL DEFAULT TRUE,
  items_count INTEGER NOT NULL DEFAULT 0,
  raw_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Anti-Resit Berganda: Elakkan gambar sama atau cap jari resit sama diimbas dua kali bagi kedai sama
CREATE UNIQUE INDEX IF NOT EXISTS uq_receipts_store_image_hash
  ON public.receipts(store_id, image_hash)
  WHERE gatekeeper_status = 'approved';

CREATE UNIQUE INDEX IF NOT EXISTS uq_receipts_store_fingerprint
  ON public.receipts(store_id, receipt_fingerprint)
  WHERE gatekeeper_status = 'approved' AND receipt_fingerprint <> '';

CREATE INDEX IF NOT EXISTS idx_receipts_store_created ON public.receipts(store_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- 3. INVENTORY ITEMS (Penukar Karton ke Unit Runcit + Pengesan Tarikh Luput)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.inventory_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  receipt_id UUID REFERENCES public.receipts(id) ON DELETE SET NULL,
  sku TEXT DEFAULT '',
  product_name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Barangan Runcit',
  supplier_name TEXT DEFAULT '',
  carton_qty INTEGER NOT NULL DEFAULT 1,
  units_per_carton INTEGER NOT NULL DEFAULT 1,
  total_units INTEGER NOT NULL DEFAULT 1,
  unit_label TEXT NOT NULL DEFAULT 'pek',
  carton_cost NUMERIC(12, 2) NOT NULL DEFAULT 0,
  unit_cost NUMERIC(12, 2) NOT NULL DEFAULT 0,
  selling_price NUMERIC(12, 2) NOT NULL DEFAULT 0,
  expiry_date DATE,
  low_stock_threshold INTEGER NOT NULL DEFAULT 10,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_inventory_store ON public.inventory_items(store_id);
CREATE INDEX IF NOT EXISTS idx_inventory_expiry ON public.inventory_items(store_id, expiry_date);

-- ----------------------------------------------------------------------------
-- 4. DIGITAL BUKU 555 (Buku Hutang Pelanggan + WhatsApp 1-Klik)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.buku555_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  notes TEXT DEFAULT '',
  total_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  paid_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  balance NUMERIC(12, 2) GENERATED ALWAYS AS (GREATEST(total_amount - paid_amount, 0)) STORED,
  status TEXT NOT NULL DEFAULT 'unpaid' CHECK (status IN ('unpaid', 'partial', 'paid')),
  due_date DATE,
  last_reminded_at TIMESTAMPTZ,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.buku555_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_id UUID NOT NULL REFERENCES public.buku555_entries(id) ON DELETE CASCADE,
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  payment_method TEXT NOT NULL DEFAULT 'Tunai',
  note TEXT DEFAULT '',
  paid_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_buku555_store ON public.buku555_entries(store_id, status);

-- ----------------------------------------------------------------------------
-- 5. PAYMENT TRANSACTIONS (Pembayaran FPX ToyyibPay + Webhook)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payment_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  bill_code TEXT NOT NULL UNIQUE,
  order_id TEXT NOT NULL UNIQUE,
  plan_tier TEXT NOT NULL CHECK (plan_tier IN ('asas', 'pro', 'bisnes')),
  amount_rm NUMERIC(10, 2) NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'failed')),
  toyyibpay_status_id TEXT DEFAULT '',
  transaction_ref TEXT DEFAULT '',
  webhook_payload JSONB DEFAULT '{}'::jsonb,
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payments_store ON public.payment_transactions(store_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- 6. ROW LEVEL SECURITY (RLS)
-- ----------------------------------------------------------------------------
ALTER TABLE public.stores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.receipts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buku555_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buku555_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_transactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "store_owner_select" ON public.stores;
CREATE POLICY "store_owner_select" ON public.stores
  FOR ALL USING (auth.uid() = owner_user_id);

DROP POLICY IF EXISTS "receipts_store_access" ON public.receipts;
CREATE POLICY "receipts_store_access" ON public.receipts
  FOR ALL USING (
    store_id IN (SELECT id FROM public.stores WHERE owner_user_id = auth.uid())
  );

DROP POLICY IF EXISTS "inventory_store_access" ON public.inventory_items;
CREATE POLICY "inventory_store_access" ON public.inventory_items
  FOR ALL USING (
    store_id IN (SELECT id FROM public.stores WHERE owner_user_id = auth.uid())
  );

DROP POLICY IF EXISTS "buku555_store_access" ON public.buku555_entries;
CREATE POLICY "buku555_store_access" ON public.buku555_entries
  FOR ALL USING (
    store_id IN (SELECT id FROM public.stores WHERE owner_user_id = auth.uid())
  );

DROP POLICY IF EXISTS "buku555_payments_store_access" ON public.buku555_payments;
CREATE POLICY "buku555_payments_store_access" ON public.buku555_payments
  FOR ALL USING (
    store_id IN (SELECT id FROM public.stores WHERE owner_user_id = auth.uid())
  );

DROP POLICY IF EXISTS "payments_store_access" ON public.payment_transactions;
CREATE POLICY "payments_store_access" ON public.payment_transactions
  FOR SELECT USING (
    store_id IN (SELECT id FROM public.stores WHERE owner_user_id = auth.uid())
  );

-- ----------------------------------------------------------------------------
-- 7. RPC FUNCTIONS:
--    - clear_demo_data: Kosongkan semua rekod demo (is_demo = TRUE)
--    - activate_rolling_subscription: Rolling 30 Hari + 3 Hari Tempoh Ehsan
--      + Auto-Reset Kuota ke 0 + Kosongkan Data Demo secara automatik
--    - increment_scan_quota: Tolak kuota HANYA bila resit sah (lulus Gatekeeper)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.clear_demo_data(p_store_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_deleted_inventory INTEGER;
  v_deleted_receipts INTEGER;
  v_deleted_buku555 INTEGER;
BEGIN
  DELETE FROM public.inventory_items WHERE store_id = p_store_id AND is_demo = TRUE;
  GET DIAGNOSTICS v_deleted_inventory = ROW_COUNT;

  DELETE FROM public.receipts WHERE store_id = p_store_id AND is_demo = TRUE;
  GET DIAGNOSTICS v_deleted_receipts = ROW_COUNT;

  DELETE FROM public.buku555_entries WHERE store_id = p_store_id AND is_demo = TRUE;
  GET DIAGNOSTICS v_deleted_buku555 = ROW_COUNT;

  UPDATE public.stores
  SET demo_cleared = TRUE,
      updated_at = NOW()
  WHERE id = p_store_id;

  RETURN jsonb_build_object(
    'cleared', TRUE,
    'deleted_inventory', v_deleted_inventory,
    'deleted_receipts', v_deleted_receipts,
    'deleted_buku555', v_deleted_buku555
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.activate_rolling_subscription(
  p_store_id UUID,
  p_plan_tier TEXT,
  p_quota_limit INTEGER
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_now TIMESTAMPTZ := NOW();
  v_current_end TIMESTAMPTZ;
  v_new_end TIMESTAMPTZ;
  v_grace_end TIMESTAMPTZ;
  v_demo_result JSONB;
BEGIN
  SELECT subscription_ends_at INTO v_current_end
  FROM public.stores
  WHERE id = p_store_id;

  -- Rolling 30 Hari: Jika masih aktif, sambung 30 hari dari tarikh tamat semasa;
  -- jika sudah tamat / pelan percuma, mula 30 hari dari sekarang.
  IF v_current_end IS NOT NULL AND v_current_end > v_now THEN
    v_new_end := v_current_end + INTERVAL '30 days';
  ELSE
    v_new_end := v_now + INTERVAL '30 days';
  END IF;

  -- Tambah 3 Hari Tempoh Ehsan selepas tamat langganan
  v_grace_end := v_new_end + INTERVAL '3 days';

  -- Kosongkan Data Demo secara automatik apabila naik taraf ke pelan berbayar
  v_demo_result := public.clear_demo_data(p_store_id);

  -- Kemas kini pelan + Auto-Reset Kuota ke 0
  UPDATE public.stores
  SET plan_tier = p_plan_tier,
      subscription_status = 'active',
      subscription_started_at = v_now,
      subscription_ends_at = v_new_end,
      grace_ends_at = v_grace_end,
      scan_quota_limit = p_quota_limit,
      scans_used = 0,
      quota_reset_at = v_now,
      demo_cleared = TRUE,
      updated_at = v_now
  WHERE id = p_store_id;

  RETURN jsonb_build_object(
    'store_id', p_store_id,
    'plan_tier', p_plan_tier,
    'subscription_ends_at', v_new_end,
    'grace_ends_at', v_grace_end,
    'scans_used', 0,
    'scan_quota_limit', p_quota_limit,
    'demo_cleared', v_demo_result
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.increment_scan_quota(p_store_id UUID)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_used INTEGER;
BEGIN
  UPDATE public.stores
  SET scans_used = scans_used + 1,
      updated_at = NOW()
  WHERE id = p_store_id
  RETURNING scans_used INTO v_used;

  RETURN v_used;
END;
$$;
