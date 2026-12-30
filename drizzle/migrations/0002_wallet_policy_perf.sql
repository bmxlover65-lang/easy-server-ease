DROP POLICY "wallet_topups read own or admin" ON public.wallet_topups;
CREATE POLICY "wallet_topups read own or admin" ON public.wallet_topups FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id OR (select public.has_role((select auth.uid()), 'admin'::app_role)));
DROP POLICY "wallet_transactions read own or admin" ON public.wallet_transactions;
CREATE POLICY "wallet_transactions read own or admin" ON public.wallet_transactions FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id OR (select public.has_role((select auth.uid()), 'admin'::app_role)));