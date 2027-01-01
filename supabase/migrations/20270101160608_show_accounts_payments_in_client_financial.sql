-- Mirror Accounts payments into the associated client's Financial Tracking.
-- Keep all existing write restrictions and other client/employee RLS.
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
    or (client_id is not null and client_id = (select app_private.own_client_id()))
  );

commit;
