-- =====================================================================
-- SOLAR BUSINESS & PROJECT MANAGEMENT SYSTEM - initial schema
-- Access model: all tables have RLS enabled and NO policies for the
-- anon / authenticated roles. The Next.js server talks to the database
-- with the service-role key only (never shipped to the browser).
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- Human-readable code generator (LD-2026-00001 etc.) ----------
create table if not exists public.code_counters (
  prefix text not null,
  year   int  not null,
  value  int  not null default 0,
  primary key (prefix, year)
);

create or replace function public.next_code(p_prefix text)
returns text language plpgsql as $$
declare
  v_year int := extract(year from now() at time zone 'Asia/Kolkata')::int;
  v_val  int;
begin
  insert into public.code_counters(prefix, year, value) values (p_prefix, v_year, 1)
  on conflict (prefix, year) do update set value = public.code_counters.value + 1
  returning value into v_val;
  return p_prefix || '-' || v_year || '-' || lpad(v_val::text, 5, '0');
end $$;

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

-- ---------- Employees ----------
create table if not exists public.employees (
  id           uuid primary key default gen_random_uuid(),
  emp_code     text unique,
  full_name    text not null,
  email        text not null unique,
  phone        text,
  department   text,
  designation  text,
  role         text not null default 'Employee'
               check (role in ('Administrator','Manager','Employee')),
  status       text not null default 'Active' check (status in ('Active','Inactive')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create or replace function public.employees_before_insert()
returns trigger language plpgsql as $$
begin
  if new.emp_code is null then new.emp_code := public.next_code('EMP'); end if;
  new.email := lower(trim(new.email));
  return new;
end $$;
drop trigger if exists trg_employees_bi on public.employees;
create trigger trg_employees_bi before insert on public.employees
  for each row execute function public.employees_before_insert();
drop trigger if exists trg_employees_bu on public.employees;
create trigger trg_employees_bu before update on public.employees
  for each row execute function public.touch_updated_at();

-- ---------- Customers ----------
create table if not exists public.customers (
  id                          uuid primary key default gen_random_uuid(),
  customer_code               text unique,
  company_name                text not null,
  contact_person              text,
  contact_number              text,
  email                       text,
  billing_address             text,
  billing_pin_code            text,
  site_address                text,
  site_pin_code               text,
  state                       text,
  district                    text,
  company_type                text,
  customer_category           text not null default 'New'
    check (customer_category in ('New','Key Account','Repeat','Strategic','Government','Channel Partner Sourced','Other')),
  assigned_sales_employee_id  uuid references public.employees(id) on delete set null,
  source_lead_id              uuid,
  created_by                  text,
  created_at                  timestamptz not null default now(),
  updated_at                  timestamptz not null default now(),
  -- normalised key used to stop duplicate customers: company name (letters/digits only) + PIN
  dedupe_key text generated always as (
    lower(regexp_replace(company_name, '[^a-zA-Z0-9]', '', 'g')) || '|' || coalesce(billing_pin_code, '')
  ) stored
);
create unique index if not exists customers_dedupe_key_uq on public.customers(dedupe_key);
create index if not exists customers_email_idx on public.customers(lower(email));

create or replace function public.customers_before_insert()
returns trigger language plpgsql as $$
begin
  if new.customer_code is null then new.customer_code := public.next_code('CUS'); end if;
  return new;
end $$;
drop trigger if exists trg_customers_bi on public.customers;
create trigger trg_customers_bi before insert on public.customers
  for each row execute function public.customers_before_insert();
drop trigger if exists trg_customers_bu on public.customers;
create trigger trg_customers_bu before update on public.customers
  for each row execute function public.touch_updated_at();

-- ---------- Leads ----------
create table if not exists public.leads (
  id                   uuid primary key default gen_random_uuid(),
  lead_code            text unique,
  company_name         text not null check (length(trim(company_name)) > 0),
  contact_person       text not null check (length(trim(contact_person)) > 0),
  contact_number       text not null check (contact_number ~ '^[0-9+\-\s()]{7,20}$'),
  email                text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  company_address      text not null check (length(trim(company_address)) > 0),
  pin_code             text not null check (pin_code ~ '^[1-9][0-9]{5}$'),
  company_type         text not null check (company_type in ('Industrial','Commercial','Residential','Government','Educational Institution','Hospital','Manufacturing','Developer','Investor','Channel Partner','Other')),
  lead_source          text not null check (lead_source in ('Direct Sales','Channel Partner','Website','Referral','Existing Customer','Tender','Exhibition','Cold Calling','Other')),
  project_type         text not null check (project_type in ('Solar EPC','IPP','CAPEX','RESCO','Rooftop Solar','Ground-Mounted Solar','Open Access Solar','Hybrid Solar','Other')),
  proposed_capacity    numeric(12,3) check (proposed_capacity is null or proposed_capacity >= 0),
  capacity_unit        text not null default 'kWp' check (capacity_unit in ('kWp','MWp')),
  state                text,
  district             text,
  lead_status          text not null default 'New' check (lead_status in ('New','Contacted','Initial Discussion','Site Visit Planned','Site Visit Completed','Technical Evaluation','Commercial Negotiation','Proposal Submitted','Follow-up','Qualified','Converted','Lost','On Hold')),
  handling_incharge_id uuid references public.employees(id) on delete set null,
  channel_partner_id   uuid,
  remarks              text,
  lost_reason          text,
  last_follow_up_at    timestamptz,
  next_follow_up_date  date,
  customer_id          uuid references public.customers(id) on delete set null,
  converted_at         timestamptz,
  is_archived          boolean not null default false,
  created_by           text not null,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
create index if not exists leads_status_idx   on public.leads(lead_status) where not is_archived;
create index if not exists leads_created_idx  on public.leads(created_at desc);
create index if not exists leads_incharge_idx on public.leads(handling_incharge_id);

alter table public.customers drop constraint if exists customers_source_lead_fk;
alter table public.customers add constraint customers_source_lead_fk
  foreign key (source_lead_id) references public.leads(id) on delete set null;

-- ---------- Opportunities (one per lead, created automatically) ----------
create table if not exists public.opportunities (
  id                uuid primary key default gen_random_uuid(),
  opportunity_code  text unique,
  lead_id           uuid not null unique references public.leads(id) on delete cascade,
  customer_id       uuid references public.customers(id) on delete set null,
  title             text not null,
  classification    text not null default 'INITIAL LEAD / PROJECT OPPORTUNITY'
    check (classification in (
      'INITIAL LEAD / PROJECT OPPORTUNITY',
      'CONVERTED - AWAITING PROJECT APPROVAL',
      'APPROVED SOLAR EPC PROJECT',
      'APPROVED IPP PROJECT',
      'ON HOLD',
      'LOST')),
  stage             text not null default 'New',
  project_type      text,
  proposed_capacity numeric(12,3),
  capacity_unit     text,
  estimated_value   numeric(16,2),
  approved_by       text,
  approved_at       timestamptz,
  created_by        text not null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index if not exists opportunities_class_idx on public.opportunities(classification);
drop trigger if exists trg_opportunities_bu on public.opportunities;
create trigger trg_opportunities_bu before update on public.opportunities
  for each row execute function public.touch_updated_at();

-- ---------- Lead follow-ups & activity history ----------
create table if not exists public.lead_follow_ups (
  id                  uuid primary key default gen_random_uuid(),
  lead_id             uuid not null references public.leads(id) on delete cascade,
  follow_up_date      date not null default current_date,
  mode                text not null default 'Phone Call'
    check (mode in ('Phone Call','Email','Meeting','Site Visit','Video Call','WhatsApp','Other')),
  notes               text not null,
  next_follow_up_date date,
  created_by          text not null,
  created_at          timestamptz not null default now()
);
create index if not exists follow_ups_lead_idx on public.lead_follow_ups(lead_id, created_at desc);

create table if not exists public.activity_log (
  id            uuid primary key default gen_random_uuid(),
  lead_id       uuid references public.leads(id) on delete cascade,
  customer_id   uuid references public.customers(id) on delete cascade,
  activity_type text not null,
  description   text,
  old_value     text,
  new_value     text,
  created_by    text not null,
  created_at    timestamptz not null default now()
);
create index if not exists activity_lead_idx on public.activity_log(lead_id, created_at desc);
create index if not exists activity_customer_idx on public.activity_log(customer_id, created_at desc);

-- Lead triggers: code, opportunity record, history
create or replace function public.leads_before_insert()
returns trigger language plpgsql as $$
begin
  if new.lead_code is null then new.lead_code := public.next_code('LD'); end if;
  new.email := lower(trim(new.email));
  return new;
end $$;

create or replace function public.leads_after_insert()
returns trigger language plpgsql as $$
begin
  -- Every new lead gets its initial business opportunity record.
  -- It is NOT an approved EPC / IPP project at this stage.
  insert into public.opportunities(opportunity_code, lead_id, title, classification, stage,
                                   project_type, proposed_capacity, capacity_unit, created_by)
  values (public.next_code('OPP'), new.id,
          new.company_name || ' - ' || new.project_type,
          'INITIAL LEAD / PROJECT OPPORTUNITY', new.lead_status,
          new.project_type, new.proposed_capacity, new.capacity_unit, new.created_by);

  insert into public.activity_log(lead_id, activity_type, description, new_value, created_by)
  values (new.id, 'Lead Created', 'Lead ' || new.lead_code || ' registered', new.lead_status, new.created_by);
  return new;
end $$;

create or replace function public.leads_before_update()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  new.email := lower(trim(new.email));
  return new;
end $$;

create or replace function public.leads_after_update()
returns trigger language plpgsql as $$
begin
  -- keep the opportunity in step with the lead (classification is changed only by conversion/approval)
  update public.opportunities
     set stage = new.lead_status,
         project_type = new.project_type,
         proposed_capacity = new.proposed_capacity,
         capacity_unit = new.capacity_unit,
         title = new.company_name || ' - ' || new.project_type,
         classification = case
            when new.lead_status = 'Lost' then 'LOST'
            when new.lead_status = 'On Hold' and classification = 'INITIAL LEAD / PROJECT OPPORTUNITY' then 'ON HOLD'
            when old.lead_status in ('Lost','On Hold') and new.lead_status not in ('Lost','On Hold')
                 and classification in ('LOST','ON HOLD')
              then case when new.customer_id is not null then 'CONVERTED - AWAITING PROJECT APPROVAL'
                        else 'INITIAL LEAD / PROJECT OPPORTUNITY' end
            else classification end
   where lead_id = new.id;
  return new;
end $$;

drop trigger if exists trg_leads_bi on public.leads;
create trigger trg_leads_bi before insert on public.leads for each row execute function public.leads_before_insert();
drop trigger if exists trg_leads_ai on public.leads;
create trigger trg_leads_ai after insert on public.leads for each row execute function public.leads_after_insert();
drop trigger if exists trg_leads_bu on public.leads;
create trigger trg_leads_bu before update on public.leads for each row execute function public.leads_before_update();
drop trigger if exists trg_leads_au on public.leads;
create trigger trg_leads_au after update on public.leads for each row execute function public.leads_after_update();

-- ---------- Lead -> Customer conversion (idempotent, no duplicates) ----------
create or replace function public.convert_lead(
  p_lead_id uuid,
  p_user text,
  p_customer_category text default 'New',
  p_site_address text default null,
  p_site_pin_code text default null
) returns jsonb language plpgsql as $$
declare
  v_lead     public.leads%rowtype;
  v_key      text;
  v_customer uuid;
  v_created  boolean := false;
begin
  select * into v_lead from public.leads where id = p_lead_id for update;
  if not found then raise exception 'Lead not found'; end if;
  if v_lead.is_archived then raise exception 'Archived leads cannot be converted'; end if;
  if v_lead.lead_status = 'Lost' then raise exception 'Lost leads cannot be converted. Re-open the lead first.'; end if;

  -- Already converted: return the existing customer (idempotent)
  if v_lead.customer_id is not null then
    return jsonb_build_object('customer_id', v_lead.customer_id, 'created', false, 'already_converted', true);
  end if;

  v_key := lower(regexp_replace(v_lead.company_name, '[^a-zA-Z0-9]', '', 'g')) || '|' || v_lead.pin_code;
  -- serialise concurrent conversions of the same company
  perform pg_advisory_xact_lock(hashtext(v_key));

  select id into v_customer from public.customers
   where dedupe_key = v_key
      or (email is not null and lower(email) = lower(v_lead.email))
   order by created_at limit 1;

  if v_customer is null then
    insert into public.customers(company_name, contact_person, contact_number, email,
        billing_address, billing_pin_code, site_address, site_pin_code, state, district,
        company_type, customer_category, assigned_sales_employee_id, source_lead_id, created_by)
    values (v_lead.company_name, v_lead.contact_person, v_lead.contact_number, v_lead.email,
        v_lead.company_address, v_lead.pin_code,
        coalesce(nullif(trim(p_site_address), ''), v_lead.company_address),
        coalesce(nullif(trim(p_site_pin_code), ''), v_lead.pin_code),
        v_lead.state, v_lead.district, v_lead.company_type,
        coalesce(p_customer_category, 'New'), v_lead.handling_incharge_id, v_lead.id, p_user)
    returning id into v_customer;
    v_created := true;
    insert into public.activity_log(customer_id, lead_id, activity_type, description, created_by)
    values (v_customer, v_lead.id, 'Customer Created', 'Customer created from lead ' || v_lead.lead_code, p_user);
  else
    insert into public.activity_log(customer_id, lead_id, activity_type, description, created_by)
    values (v_customer, v_lead.id, 'Lead Linked', 'Lead ' || v_lead.lead_code || ' linked to existing customer', p_user);
  end if;

  update public.leads
     set customer_id = v_customer, lead_status = 'Converted', converted_at = now()
   where id = v_lead.id;

  update public.opportunities
     set customer_id = v_customer,
         classification = 'CONVERTED - AWAITING PROJECT APPROVAL'
   where lead_id = v_lead.id;

  insert into public.activity_log(lead_id, customer_id, activity_type, description, old_value, new_value, created_by)
  values (v_lead.id, v_customer, 'Lead Converted', 'Lead converted to customer', v_lead.lead_status, 'Converted', p_user);

  return jsonb_build_object('customer_id', v_customer, 'created', v_created, 'already_converted', false);
end $$;

-- ---------- Channel partners ----------
create table if not exists public.channel_partners (
  id                    uuid primary key default gen_random_uuid(),
  partner_code          text unique,
  company_name          text not null,
  partner_name          text not null,
  contact_person        text,
  phone                 text,
  email                 text,
  address               text,
  pin_code              text,
  partner_type          text,
  territory             text,
  assigned_manager_id   uuid references public.employees(id) on delete set null,
  commission_agreement  text,
  registration_date     date not null default current_date,
  partner_status        text not null default 'Active',
  created_by            text,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);
create or replace function public.partners_before_insert()
returns trigger language plpgsql as $$
begin
  if new.partner_code is null then new.partner_code := public.next_code('CP'); end if;
  return new;
end $$;
drop trigger if exists trg_partners_bi on public.channel_partners;
create trigger trg_partners_bi before insert on public.channel_partners
  for each row execute function public.partners_before_insert();
drop trigger if exists trg_partners_bu on public.channel_partners;
create trigger trg_partners_bu before update on public.channel_partners
  for each row execute function public.touch_updated_at();

alter table public.leads drop constraint if exists leads_channel_partner_fk;
alter table public.leads add constraint leads_channel_partner_fk
  foreign key (channel_partner_id) references public.channel_partners(id) on delete set null;

-- ---------- Generic records for modules whose detailed spec is pending ----------
create table if not exists public.module_records (
  id              uuid primary key default gen_random_uuid(),
  module          text not null,
  record_code     text unique,
  title           text not null,
  status          text not null default 'Open',
  opportunity_id  uuid references public.opportunities(id) on delete set null,
  customer_id     uuid references public.customers(id) on delete set null,
  owner_id        uuid references public.employees(id) on delete set null,
  data            jsonb not null default '{}'::jsonb,
  created_by      text not null,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index if not exists module_records_module_idx on public.module_records(module, created_at desc);
create or replace function public.module_records_before_insert()
returns trigger language plpgsql as $$
begin
  if new.record_code is null then new.record_code := public.next_code(upper(left(new.module, 3))); end if;
  return new;
end $$;
drop trigger if exists trg_module_records_bi on public.module_records;
create trigger trg_module_records_bi before insert on public.module_records
  for each row execute function public.module_records_before_insert();
drop trigger if exists trg_module_records_bu on public.module_records;
create trigger trg_module_records_bu before update on public.module_records
  for each row execute function public.touch_updated_at();

-- ---------- Row Level Security: server (service role) only ----------
alter table public.code_counters    enable row level security;
alter table public.employees        enable row level security;
alter table public.customers        enable row level security;
alter table public.leads            enable row level security;
alter table public.opportunities    enable row level security;
alter table public.lead_follow_ups  enable row level security;
alter table public.activity_log     enable row level security;
alter table public.channel_partners enable row level security;
alter table public.module_records   enable row level security;

-- functions: not callable by browser roles
do $$
declare f text;
begin
  foreach f in array array[
    'public.next_code(text)',
    'public.convert_lead(uuid,text,text,text,text)'
  ] loop
    execute format('revoke execute on function %s from public', f);
    if exists (select 1 from pg_roles where rolname = 'anon') then
      execute format('revoke execute on function %s from anon, authenticated', f);
      execute format('grant execute on function %s to service_role', f);
    end if;
  end loop;
end $$;

-- Pin search_path on all functions
alter function public.next_code(text)                    set search_path = public, pg_temp;
alter function public.touch_updated_at()                 set search_path = public, pg_temp;
alter function public.employees_before_insert()          set search_path = public, pg_temp;
alter function public.customers_before_insert()          set search_path = public, pg_temp;
alter function public.leads_before_insert()              set search_path = public, pg_temp;
alter function public.leads_after_insert()               set search_path = public, pg_temp;
alter function public.leads_before_update()              set search_path = public, pg_temp;
alter function public.leads_after_update()               set search_path = public, pg_temp;
alter function public.convert_lead(uuid,text,text,text,text) set search_path = public, pg_temp;
alter function public.partners_before_insert()           set search_path = public, pg_temp;
alter function public.module_records_before_insert()     set search_path = public, pg_temp;

-- ---------- Seed employees (edit in Employee Management) ----------
insert into public.employees(full_name, email, phone, department, designation, role) values
  ('Arun Kumar',      'arun.kumar@example.com',   '9840000001', 'Sales',       'Sales Manager',        'Manager'),
  ('Priya Raman',     'priya.raman@example.com',  '9840000002', 'Sales',       'Senior Sales Engineer','Employee'),
  ('Karthik Selvam',  'karthik.s@example.com',    '9840000003', 'Business Development', 'BD Executive','Employee'),
  ('Meena Sundar',    'meena.sundar@example.com', '9840000004', 'Channel Sales','Channel Manager',     'Manager'),
  ('Vignesh Babu',    'vignesh.b@example.com',    '9840000005', 'Projects',    'Project Engineer',     'Employee')
on conflict (email) do nothing;
