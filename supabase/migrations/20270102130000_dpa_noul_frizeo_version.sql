-- Allow the production DPA version that names Noul Frizeo.
-- Historical versions stay valid. Acceptance on production stays off.

alter table public.salon_dpa_acceptances
  drop constraint if exists salon_dpa_acceptances_version;

alter table public.salon_dpa_acceptances
  add constraint salon_dpa_acceptances_version check (
    (
      document_version = 'dpa-proiect-2026-11-15'
      and document_hash is null
    )
    or (
      document_version = 'dpa-proiect-2026-11-15-915'
      and document_hash ~ '^[0-9a-f]{64}$'
    )
    or (
      document_version in (
        'dpa-2026-11-15',
        'dpa-2027-01-01',
        'dpa-2027-01-02',
        'dpa-2027-01-03',
        'dpa-2027-01-04'
      )
      and document_hash ~ '^[0-9a-f]{64}$'
      and length(btrim(salon_legal_name)) >= 2
      and length(btrim(salon_cui)) >= 2
      and length(btrim(salon_address)) >= 5
      and length(btrim(representative_name)) >= 2
      and representative_confirmed is true
      and acceptance_method = 'electronic_dashboard'
    )
  );
