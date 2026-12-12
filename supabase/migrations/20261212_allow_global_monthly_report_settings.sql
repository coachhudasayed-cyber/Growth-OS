alter table public.app_settings
  drop constraint if exists app_settings_scope_check;

alter table public.app_settings
  add constraint app_settings_scope_check
  check (
    (
      (
        key = 'content_library_categories_v2'
        or key like 'weekly_report_%'
        or key = 'client_daily_report_questions_global'
        or key like 'monthly_report_%'
      )
      and client_id is null
    )
    or
    (
      key <> 'content_library_categories_v2'
      and key not like 'weekly_report_%'
      and key <> 'client_daily_report_questions_global'
      and key not like 'monthly_report_%'
      and client_id is not null
    )
  );
