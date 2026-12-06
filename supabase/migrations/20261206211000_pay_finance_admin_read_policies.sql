-- Administrative read policies for the PAY foundation. Staging rollout remains manual.

drop policy if exists finance_pay_tier_rules_admin_read_all on public.finance_pay_tier_rules;
create policy finance_pay_tier_rules_admin_read_all
  on public.finance_pay_tier_rules for select to authenticated
  using (public.has_role(auth.uid(), 'admin'::public.app_role));

drop policy if exists finance_pay_evaluations_admin_read on public.finance_pay_evaluations;
create policy finance_pay_evaluations_admin_read
  on public.finance_pay_evaluations for select to authenticated
  using (public.has_role(auth.uid(), 'admin'::public.app_role));

drop policy if exists finance_pay_delinquencies_admin_read on public.finance_pay_delinquencies;
create policy finance_pay_delinquencies_admin_read
  on public.finance_pay_delinquencies for select to authenticated
  using (public.has_role(auth.uid(), 'admin'::public.app_role));

drop policy if exists finance_pay_statements_admin_read on public.finance_pay_statements;
create policy finance_pay_statements_admin_read
  on public.finance_pay_statements for select to authenticated
  using (public.has_role(auth.uid(), 'admin'::public.app_role));

drop policy if exists finance_pay_restructures_admin_read on public.finance_pay_restructures;
create policy finance_pay_restructures_admin_read
  on public.finance_pay_restructures for select to authenticated
  using (public.has_role(auth.uid(), 'admin'::public.app_role));

drop policy if exists finance_pay_payment_allocations_admin_read on public.finance_pay_payment_allocations;
create policy finance_pay_payment_allocations_admin_read
  on public.finance_pay_payment_allocations for select to authenticated
  using (public.has_role(auth.uid(), 'admin'::public.app_role));

notify pgrst, 'reload schema';
