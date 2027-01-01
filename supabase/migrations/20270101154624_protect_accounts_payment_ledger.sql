-- Protect the admin's personal Accounts payment ledger independently of the
-- existing client/employee RLS. Restrictive policies compose with the existing
-- policies (AND); no payment rows are rewritten, deleted, or moved.
-- Keep classification in sync with lib/financialLogic.ts:getPaymentLedger.
begin;

drop policy if exists accounts_payment_ledger_select on public.app_records;
create policy accounts_payment_ledger_select
  on public.app_records as restrictive for select to authenticated
  using (
  (select app_private.is_admin())
  or collection <> 'payments'
  or (case
    when data->>'ledger' in ('accounts', 'client_financial') then data->>'ledger'
    when data->>'category' = 'ad_spend' then 'client_financial'
    when data ? 'agreementId' then 'accounts'
    else 'client_financial'
  end) = 'client_financial'
);

drop policy if exists accounts_payment_ledger_insert on public.app_records;
create policy accounts_payment_ledger_insert
  on public.app_records as restrictive for insert to authenticated
  with check (
  (select app_private.is_admin())
  or collection <> 'payments'
  or (case
    when data->>'ledger' in ('accounts', 'client_financial') then data->>'ledger'
    when data->>'category' = 'ad_spend' then 'client_financial'
    when data ? 'agreementId' then 'accounts'
    else 'client_financial'
  end) = 'client_financial'
);

drop policy if exists accounts_payment_ledger_update on public.app_records;
create policy accounts_payment_ledger_update
  on public.app_records as restrictive for update to authenticated
  using (
  (select app_private.is_admin())
  or collection <> 'payments'
  or (case
    when data->>'ledger' in ('accounts', 'client_financial') then data->>'ledger'
    when data->>'category' = 'ad_spend' then 'client_financial'
    when data ? 'agreementId' then 'accounts'
    else 'client_financial'
  end) = 'client_financial'
)
  with check (
  (select app_private.is_admin())
  or collection <> 'payments'
  or (case
    when data->>'ledger' in ('accounts', 'client_financial') then data->>'ledger'
    when data->>'category' = 'ad_spend' then 'client_financial'
    when data ? 'agreementId' then 'accounts'
    else 'client_financial'
  end) = 'client_financial'
);

drop policy if exists accounts_payment_ledger_delete on public.app_records;
create policy accounts_payment_ledger_delete
  on public.app_records as restrictive for delete to authenticated
  using (
  (select app_private.is_admin())
  or collection <> 'payments'
  or (case
    when data->>'ledger' in ('accounts', 'client_financial') then data->>'ledger'
    when data->>'category' = 'ad_spend' then 'client_financial'
    when data ? 'agreementId' then 'accounts'
    else 'client_financial'
  end) = 'client_financial'
);

commit;
