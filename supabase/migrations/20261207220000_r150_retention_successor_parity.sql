-- R150 · C4: retention successors made by the 08:00 run match the ones a person starts by hand.
-- queue_automated_emails() created the successor case with lender, rate, rate end and address only;
-- startRetentionCase() in admin/app.js (and the mock) also copies product_name, loan_amount,
-- property_value, erc_end_date, term_years, sets lead_source 'Repeat client', and turns a purchase
-- into a remortgage. This brings the nightly run into line. Nothing else in the function changes:
-- the body below is the live definition (md5 of pg_get_functiondef 8af215476ac22e4407480c78df9da484
-- on 7 Dec 2026) with the three R150 edits. CREATE OR REPLACE keeps the existing grants.
-- Idempotent: running it twice leaves the same function.

CREATE OR REPLACE FUNCTION public.queue_automated_emails()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  reminder_months int := coalesce(nullif(get_setting('rate_reminder_months'),'')::int, 6);
  review_delay int := coalesce(nullif(get_setting('review_delay_days'),'')::int, 3);
  referral_delay int := coalesce(nullif(get_setting('referral_delay_days'),'')::int, 21);
  promo_ok boolean := get_setting_on('financial_promotions_approved');  -- R84 (F5): tolerant on/1/true test
  sms_on boolean := get_setting_on('sms_enabled') and get_setting_on('auto_sms_rate_end');  -- R84 (F5)
  r record;
  new_case uuid;
  owner_id uuid := (select id from profiles where role = 'owner' order by created_at limit 1);  -- R84 (F4): fallback assignee
  assignee uuid;  -- R84 (F4): resolved owner of the successor + its call task
  touch2_at timestamptz;
  task_due date;
  prop_full text;
  prop_label text;
  n_created int := 0;
  n_recovery int := 0;
  n_reviews int := 0;
  n_referrals int := 0;
begin
  -- R86 · V (P2): the run_watchtower guard — a SIGNED-IN caller who is not verified staff gets an
  -- empty result; the cron / service-role path (auth.uid() null) is untouched.
  if auth.uid() is not null
     and not exists (select 1 from profiles where id = auth.uid() and role in ('owner','admin','adviser','staff') and public.session_ok()) then  -- R86
    return '{}'::jsonb;
  end if;
  -- R84 (F3): serialise runs. Cron (08:00 UTC) and a human pressing "Run now" — or two humans —
  -- used to race under READ COMMITTED: both saw rate_reminder_queued_at / review_requested_at
  -- as null and both inserted, giving duplicate successor cases and duplicate client emails.
  -- The same lock key is taken by queue_comms_extras so the pair runs as one critical section.
  perform pg_advisory_xact_lock(hashtext('nexmoney.queue_comms'));  -- R84 (F3)
  for r in
    select c.id, c.client_id, c.case_kind, c.lender, c.rate_percent, c.rate_type,
           c.rate_end_date, c.rate_end_estimated, c.assigned_to, c.property_address,
           c.product_name, c.loan_amount, c.property_value, c.erc_end_date, c.term_years,  -- R150 · C4
           (c.rate_end_date < current_date) as rate_ended,
           cl.email, cl.phone, cl.sms_opt_out,
           cl.suppress_automation, cl.comms_optout  -- R84 (F2): care flags, read once per case
    from cases c join clients cl on cl.id = c.client_id
    where c.stage = 'completed'
      and c.rate_end_date is not null
      -- Forward window as before, plus a recovery lane for rates that have
      -- already ended (18 months back — beyond that the trail is cold).
      and c.rate_end_date >= current_date - interval '18 months'
      and c.rate_end_date <= current_date + (reminder_months || ' months')::interval
      and c.rate_reminder_queued_at is null
      -- R58: only a successor for THIS product cycle (same rate_end_date) blocks.
      and not exists (select 1 from cases rc where rc.retention_source_case_id = c.id
                        and rc.rate_end_date is not distinct from c.rate_end_date)
  loop
    -- Property naming: full address for the note, first address line for the task title.
    prop_full := nullif(btrim(coalesce(r.property_address, '')), '');
    prop_label := coalesce(nullif(btrim(split_part(replace(prop_full, E'\\n', ','), ',', 1)), ''), prop_full);

    -- R84 (F4): a completed case keeps its historical adviser (per-adviser history is never
    -- rewritten), but a successor + call task must land with someone who still works here. Keep
    -- r.assigned_to only while that profile is live staff; otherwise hand it to the first Owner.
    assignee := case when exists (select 1 from profiles p where p.id = r.assigned_to
                                    and p.role in ('owner','admin','adviser','staff'))
                     then r.assigned_to else owner_id end;  -- R84 (F4)

    -- R150 · C4: the successor carries what the hand-started one (Start on the Retention page) always
    -- has: product, loan, value, ERC end, term and "Repeat client"; a purchase or further advance
    -- becomes a remortgage, while buy-to-let and product transfer keep their kind.
    insert into cases (client_id, case_kind, stage, lender, rate_percent, rate_type,
                       rate_end_date, rate_end_estimated, retention_source_case_id, assigned_to,
                       property_address, product_name, loan_amount, property_value,
                       erc_end_date, term_years, lead_source)
    values (r.client_id,
            case when r.case_kind in ('buy_to_let','product_transfer') then r.case_kind else 'remortgage' end,  -- R150 · C4
            'enquiry', r.lender, r.rate_percent, r.rate_type,
            r.rate_end_date, r.rate_end_estimated, r.id, assignee,  -- R84 (F4)
            r.property_address, r.product_name, r.loan_amount, r.property_value,
            r.erc_end_date, r.term_years, 'Repeat client')  -- R150 · C4
    returning id into new_case;

    if r.rate_ended then
      insert into case_notes (case_id, body)
      values (new_case, 'Retention recovery auto-created — ' || coalesce(r.lender,'') ||
              ' deal' || case when prop_full is not null then ' on ' || prop_full else '' end ||
              ' rate ended ' || to_char(r.rate_end_date, 'DD/MM/YYYY') || ' — client likely on SVR');
    else
      insert into case_notes (case_id, body)
      values (new_case, 'Retention opportunity auto-created — current ' || coalesce(r.lender,'') ||
              ' deal' || case when prop_full is not null then ' on ' || prop_full else '' end ||
              ' ends ' || to_char(r.rate_end_date, 'DD/MM/YYYY'));
    end if;

    -- Rate-end emails only apply while the rate is still running. R7-M5: the
    -- recovery lane (rate already ended) queues nothing — "your rate is due to
    -- end" copy is wrong months after it ended. The call task created below is
    -- what drives a recovery conversation, by phone.
    -- R84 (F2): suppress_automation (Consumer Duty care flag) and comms_optout (unsubscribe link)
    -- now gate the rate-end email + chase exactly as they gate every other automated lane. The
    -- successor case, its note and the adviser's call task are still created — the human follow-up
    -- is precisely what a suppressed client should get instead of automated mail.
    if not r.rate_ended and r.email is not null and r.email <> ''
       and not coalesce(r.suppress_automation,false) and not coalesce(r.comms_optout,false) then  -- R84 (F2)
      insert into email_queue (case_id, client_id, email_type, to_email)
      values (new_case, r.client_id, 'rate_end_reminder', r.email);
      touch2_at := greatest(now() + interval '21 days', r.rate_end_date::timestamptz - interval '5 months');
      if touch2_at < r.rate_end_date::timestamptz - interval '14 days' then
        insert into email_queue (case_id, client_id, email_type, to_email, scheduled_for)
        values (new_case, r.client_id, 'rate_end_chase', r.email, touch2_at);
      end if;
    end if;

    -- Rate-end SMS (only when SMS enabled, phone present, not opted out).
    -- R7-M6: the recovery lane is excluded here for the same reason as the
    -- email above — "your rate is due to end" is the wrong tense once it has.
    if sms_on and not r.rate_ended and r.phone is not null and r.phone <> '' and not coalesce(r.sms_opt_out,false)
       and not coalesce(r.suppress_automation,false) and not coalesce(r.comms_optout,false) then  -- R84 (F2): same care gate for SMS
      insert into sms_queue (case_id, client_id, sms_type, to_phone)
      values (new_case, r.client_id, 'rate_end', r.phone);
    end if;

    task_due := greatest(least(greatest(current_date + 35, r.rate_end_date - 120), r.rate_end_date - 14), current_date + 1);
    insert into case_tasks (case_id, title, due_date, assigned_to)
    values (new_case, 'Call client — rate' ||
            case when prop_label is not null then ' on ' || prop_label else '' end ||
            case when r.rate_ended
                 then ' ended ' || to_char(r.rate_end_date, 'DD/MM/YYYY') || ', likely on SVR'
                 else ' ends ' || to_char(r.rate_end_date, 'DD/MM/YYYY') end ||
            case when r.email is null or r.email = '' then ' (no email on file!)' else '' end, task_due, assignee);  -- R84 (F4)

    update cases set rate_reminder_queued_at = now() where id = r.id;
    if r.rate_ended then
      n_recovery := n_recovery + 1;
    else
      n_created := n_created + 1;
    end if;
  end loop;

  -- Review requests (set an NPS token so the email's rating links are tamper-checked)
  if get_setting_on('nps_enabled') then  -- R84 (F5)
    with due as (
      select c.id, c.client_id, cl.email
      from cases c join clients cl on cl.id = c.client_id
      where c.stage = 'completed' and c.completed_at is not null
        and c.completed_at <= now() - (review_delay || ' days')::interval
        and c.review_requested_at is null and not coalesce(cl.comms_optout,false)
        and cl.email is not null and cl.email <> '' and not coalesce(cl.suppress_automation,false)
      -- R8-M1: drip-feed the queue instead of blasting the whole backlog in one
      -- run. Oldest completion first; the remainder is picked up by subsequent
      -- nightly runs, 5 at a time.
      order by c.completed_at
      limit 5
    ), ins as (
      insert into email_queue (case_id, client_id, email_type, to_email)
      select id, client_id, 'review_request', email from due
      returning case_id
    )
    update cases set review_requested_at = now(),
                     nps_token = coalesce(nps_token, gen_random_uuid())
    where id in (select case_id from ins);
    get diagnostics n_reviews = row_count;
  end if;

  -- Referral nudges (financial promotion — gated)
  -- R84 (F1): the Settings form writes auto_referral as "1"/"0" (bool10); the old `= 'on'` test
  -- meant this lane could never fire. Now tolerant, AND drip-fed 5 per run like review requests —
  -- 42 completed cases were eligible on the day of the fix and must not all leave in one run.
  if get_setting_on('auto_referral') and promo_ok then  -- R84 (F1/F5)
    with due as (
      select c.id, c.client_id, cl.email
      from cases c join clients cl on cl.id = c.client_id
      where c.stage = 'completed'
        and c.review_requested_at is not null
        and c.review_requested_at <= now() - (referral_delay || ' days')::interval
        and c.referral_requested_at is null
        and c.completed_at >= now() - interval '12 months'
        and cl.email is not null and cl.email <> '' and not coalesce(cl.marketing_opt_out,false) and not coalesce(cl.comms_optout,false)
        and not coalesce(cl.suppress_automation,false)
      order by c.review_requested_at  -- R84 (F1): oldest review request first
      limit 5                         -- R84 (F1): drip, matching the review-request lane
    ), ins as (
      insert into email_queue (case_id, client_id, email_type, to_email)
      select id, client_id, 'referral_request', email from due
      returning case_id
    )
    update cases set referral_requested_at = now() where id in (select case_id from ins);
    get diagnostics n_referrals = row_count;
  end if;

  return jsonb_build_object('retention_created', n_created, 'retention_recovery', n_recovery,
                            'review_requests_queued', n_reviews,
                            'referral_requests_queued', n_referrals);
end $function$;

-- Verify (expect true, true):
-- select prosrc like '%R150 · C4%' as r150, prosrc like '%session_ok()%' as gated
--   from pg_proc where proname = 'queue_automated_emails' and pronamespace = 'public'::regnamespace;
