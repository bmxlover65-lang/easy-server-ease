CREATE TABLE public.wallet_topups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  amount_usdt numeric(12,2) NOT NULL CHECK (amount_usdt > 0),
  rate_inr numeric(10,2) NOT NULL CHECK (rate_inr > 0),
  amount_inr integer NOT NULL CHECK (amount_inr > 0),
  network text NOT NULL DEFAULT 'BEP20',
  tx_hash text NOT NULL,
  screenshot_path text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
  admin_note text,
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX wallet_topups_user_idx ON public.wallet_topups (user_id, created_at DESC);
CREATE INDEX wallet_topups_status_idx ON public.wallet_topups (status, created_at DESC);
CREATE UNIQUE INDEX wallet_topups_tx_hash_uniq ON public.wallet_topups (lower(tx_hash)) WHERE status <> 'rejected';

CREATE TABLE public.wallet_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  amount_inr integer NOT NULL CHECK (amount_inr <> 0),
  kind text NOT NULL CHECK (kind IN ('topup','order_payment','adjustment')),
  topup_id uuid REFERENCES public.wallet_topups(id),
  order_id uuid REFERENCES public.orders(id),
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX wallet_transactions_user_idx ON public.wallet_transactions (user_id, created_at DESC);
CREATE UNIQUE INDEX wallet_transactions_topup_uniq ON public.wallet_transactions (topup_id) WHERE topup_id IS NOT NULL;
CREATE UNIQUE INDEX wallet_transactions_order_uniq ON public.wallet_transactions (order_id) WHERE kind = 'order_payment';

GRANT SELECT ON public.wallet_topups, public.wallet_transactions TO authenticated;
GRANT ALL ON public.wallet_topups, public.wallet_transactions TO service_role;

ALTER TABLE public.wallet_topups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallet_transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "wallet_topups read own or admin" ON public.wallet_topups FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "wallet_transactions read own or admin" ON public.wallet_transactions FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'::app_role));

-- Signed-in customer's own balance.
CREATE OR REPLACE FUNCTION public.wallet_balance()
RETURNS integer LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  SELECT COALESCE(SUM(amount_inr), 0)::integer FROM public.wallet_transactions WHERE user_id = auth.uid();
$$;
GRANT EXECUTE ON FUNCTION public.wallet_balance() TO authenticated;

-- Approve a pending top-up and credit the balance, exactly once.
CREATE OR REPLACE FUNCTION public.wallet_approve_topup(_topup uuid, _admin uuid, _amount_inr integer, _note text)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE t public.wallet_topups;
BEGIN
  IF _amount_inr IS NULL OR _amount_inr <= 0 THEN RAISE EXCEPTION 'Credit amount must be more than zero'; END IF;
  UPDATE public.wallet_topups
     SET status = 'approved', amount_inr = _amount_inr, admin_note = _note, reviewed_by = _admin, reviewed_at = now()
   WHERE id = _topup AND status = 'pending'
   RETURNING * INTO t;
  IF NOT FOUND THEN RAISE EXCEPTION 'This top-up was already reviewed'; END IF;
  INSERT INTO public.wallet_transactions (user_id, amount_inr, kind, topup_id, note)
  VALUES (t.user_id, _amount_inr, 'topup', t.id, 'USDT ' || t.network || ' top-up');
  RETURN _amount_inr;
END $$;

-- Pay a pending order from the balance: debit + mark the payment verified in one step.
CREATE OR REPLACE FUNCTION public.wallet_pay_order(_user uuid, _order uuid)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE o public.orders; bal integer;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext(_user::text));
  SELECT * INTO o FROM public.orders WHERE id = _order AND user_id = _user FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;
  IF o.status <> 'pending_payment' THEN RAISE EXCEPTION 'This order is not waiting for payment'; END IF;
  SELECT COALESCE(SUM(amount_inr), 0) INTO bal FROM public.wallet_transactions WHERE user_id = _user;
  IF bal < o.amount_inr THEN RAISE EXCEPTION 'Not enough wallet balance'; END IF;
  INSERT INTO public.wallet_transactions (user_id, amount_inr, kind, order_id, note)
  VALUES (_user, -o.amount_inr, 'order_payment', o.id, 'Order payment');
  UPDATE public.orders
     SET status = 'provisioning',
         billing = jsonb_set(COALESCE(billing, '{}'::jsonb), '{payment}',
           jsonb_build_object('method', 'wallet', 'txnRef', 'WALLET', 'status', 'verified',
                              'submittedAt', now(), 'verifiedAt', now()))
   WHERE id = o.id;
  RETURN bal - o.amount_inr;
END $$;

REVOKE ALL ON FUNCTION public.wallet_approve_topup(uuid, uuid, integer, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.wallet_pay_order(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.wallet_approve_topup(uuid, uuid, integer, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.wallet_pay_order(uuid, uuid) TO service_role;

-- Payment screenshots: customers upload only into their own folder.
CREATE POLICY "payment proofs upload own folder" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'payment-proofs' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "payment proofs read own folder" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'payment-proofs' AND (storage.foldername(name))[1] = auth.uid()::text);