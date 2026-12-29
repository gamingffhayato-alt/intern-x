-- Intern X • run once in a fresh Supabase project as the migration owner
begin;
create schema intern_x_private;
revoke all on schema intern_x_private from public, anon, authenticated;
grant usage on schema intern_x_private to authenticated;

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null check (length(trim(full_name)) between 1 and 100),
  role text not null default 'student' check (role in ('student','recruiter','faculty','admin')),
  department text not null default '' check (length(department)<=100),
  verified boolean not null default false,
  skills text[] not null default '{}' check (cardinality(skills)<=60 and length(skills::text)<=2000 and coalesce(array_ndims(skills),1)=1 and array_position(skills,null) is null),
  resume_url text check (resume_url ~ ('^'||id::text||'/[0-9a-f-]{36}[.]pdf$')),
  degree text not null default '' check(length(degree)<=100),
  graduation_year integer check(graduation_year between 1990 and 2100),
  cgpa numeric(4,2) check(cgpa between 0 and 10),
  created_at timestamptz not null default now()
);
create table public.opportunities (
  id uuid primary key default gen_random_uuid(),
  recruiter_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  title text not null check(length(trim(title)) between 2 and 120),
  company text not null check(length(trim(company)) between 1 and 100),
  type text not null check(type in ('Internship','Placement')),
  location text not null default 'Remote' check(length(location)<=100),
  compensation text not null default '' check(length(compensation)<=80),
  required_skills text[] not null check(cardinality(required_skills) between 1 and 30 and length(required_skills::text)<=1000 and array_ndims(required_skills)=1 and array_position(required_skills,null) is null),
  description text not null check(length(trim(description)) between 20 and 10000),
  eligibility text not null default '' check(length(eligibility)<=1000),
  min_cgpa numeric(4,2) not null default 0 check(min_cgpa between 0 and 10),
  deadline date not null,
  status text not null default 'pending' check(status in ('pending','open','closed','rejected')),
  created_at timestamptz not null default now()
);
create table public.applications (
  id uuid primary key default gen_random_uuid(),
  opportunity_id uuid not null references public.opportunities(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  ats_score smallint check(ats_score between 0 and 100),
  ai_feedback_json jsonb,
  resume_path text not null,
  status text not null default 'applied' check(status in ('applied','shortlisted','interview','rejected','placed','withdrawn')),
  interview_at timestamptz,
  created_at timestamptz not null default now(),
  unique(opportunity_id,student_id),
  check ((status='interview') = (interview_at is not null))
);
create table public.assessments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  opportunity_id uuid not null references public.opportunities(id) on delete cascade,
  questions_json jsonb not null check(jsonb_typeof(questions_json)='array' and jsonb_array_length(questions_json) between 5 and 10),
  score smallint check(score between 0 and 100),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  check ((score is null)=(completed_at is null))
);
create unique index active_quiz on public.assessments(student_id,opportunity_id) where completed_at is null;
create table intern_x_private.answer_keys (
  assessment_id uuid primary key references public.assessments(id) on delete cascade,
  answers smallint[] not null
);
create table intern_x_private.ai_usage (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  window_start timestamptz not null,
  requests int not null
);
create table public.drives (
  id uuid primary key default gen_random_uuid(),
  title text not null check(length(trim(title)) between 1 and 120),
  venue text not null check(length(trim(venue)) between 1 and 150),
  starts_at timestamptz not null,
  details text not null default '' check (length(details)<=1000)
);
create table public.bookmarks (
  student_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  opportunity_id uuid not null references public.opportunities(id) on delete cascade,
  primary key(student_id,opportunity_id)
);
create index profiles_dept on public.profiles(role,department);
create index opp_owner on public.opportunities(recruiter_id);
create index opp_filter on public.opportunities(status,deadline);
create index apps_student on public.applications(student_id,status);
create index apps_pdf on public.applications(resume_path);
create index exams_owner on public.assessments(student_id);
create index exams_job on public.assessments(opportunity_id);
create index saved_job on public.bookmarks(opportunity_id);

alter table public.profiles enable row level security;
alter table public.opportunities enable row level security;
alter table public.applications enable row level security;
alter table public.assessments enable row level security;
alter table public.drives enable row level security;
alter table public.bookmarks enable row level security;
alter table intern_x_private.answer_keys enable row level security;
alter table intern_x_private.ai_usage enable row level security;

-- Auth metadata is untrusted. Only requestable roles start here, always unverified.
create function intern_x_private.new_profile() returns trigger language plpgsql security definer set search_path='' as $$
begin
  insert into public.profiles(id,email,full_name,role,department)
  values(new.id,coalesce(new.email,''),left(coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'),''),nullif(split_part(new.email,'@',1),''),'Student'),100),
    case when new.raw_user_meta_data->>'role' in ('faculty','recruiter') then new.raw_user_meta_data->>'role' else 'student' end,
    left(trim(coalesce(new.raw_user_meta_data->>'department','')),100));
  return new;
end $$;
create trigger intern_x_signup after insert on auth.users for each row execute function intern_x_private.new_profile();
create function intern_x_private.sync_email() returns trigger language plpgsql security definer set search_path='' as $$
begin
  update public.profiles set email=coalesce(new.email,'') where id=new.id;
  return new;
end $$;
create trigger intern_x_email after update of email on auth.users for each row execute function intern_x_private.sync_email();

-- Academic changes invalidate a previous check. Skills are self-reported.
create function intern_x_private.reset_verification() returns trigger language plpgsql set search_path='' as $$
begin
  if row(old.full_name,old.degree,old.graduation_year,old.cgpa,old.department)
     is distinct from row(new.full_name,new.degree,new.graduation_year,new.cgpa,new.department)
  then new.verified:=false; end if;
  return new;
end $$;
create trigger reverify before update on public.profiles for each row execute function intern_x_private.reset_verification();

-- Definer predicates avoid recursive profile / opportunity / application RLS joins.
create function intern_x_private.is_role(wanted text) returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.profiles where id=auth.uid() and role=wanted and (verified or role='student'))
$$;
create function intern_x_private.in_cohort(sid uuid) returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.profiles f join public.profiles s on s.department=f.department
    where f.id=auth.uid() and f.role='faculty' and f.verified and f.department<>'' and s.id=sid and s.role='student')
$$;
create function intern_x_private.owns_job(jid uuid) returns boolean language sql stable security definer set search_path='' as $$
  select intern_x_private.is_role('recruiter') and exists(select 1 from public.opportunities where id=jid and recruiter_id=auth.uid())
$$;
create function intern_x_private.has_applicant(sid uuid) returns boolean language sql stable security definer set search_path='' as $$
  select intern_x_private.is_role('recruiter') and exists(select 1 from public.applications a join public.opportunities j on j.id=a.opportunity_id
    where j.recruiter_id=auth.uid() and a.student_id=sid and a.status<>'withdrawn')
$$;
create function intern_x_private.related_job(jid uuid) returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.applications a where a.opportunity_id=jid and (a.student_id=auth.uid() or intern_x_private.in_cohort(a.student_id)))
      or exists(select 1 from public.assessments a where a.opportunity_id=jid and a.student_id=auth.uid())
$$;
create function intern_x_private.live_job(jid uuid) returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from public.opportunities j join public.profiles p on p.id=j.recruiter_id
    where j.id=jid and j.status='open' and j.deadline >= (now() at time zone 'Asia/Kolkata')::date and p.verified and p.role='recruiter')
$$;

revoke all on public.profiles,public.opportunities,public.applications,public.assessments,public.drives,public.bookmarks from public,anon,authenticated;
grant select on public.profiles,public.opportunities,public.applications,public.assessments,public.drives,public.bookmarks to authenticated;
grant update(full_name,department,skills,resume_url,degree,graduation_year,cgpa) on public.profiles to authenticated;
grant insert(title,company,type,location,compensation,required_skills,description,eligibility,min_cgpa,deadline) on public.opportunities to authenticated;
grant update(title,company,type,location,compensation,required_skills,description,eligibility,min_cgpa,deadline) on public.opportunities to authenticated;
grant insert,update,delete on public.drives to authenticated;
grant insert(opportunity_id),delete on public.bookmarks to authenticated;
grant select on public.profiles,public.opportunities,public.applications,public.assessments to service_role;

create policy profile_read on public.profiles for select to authenticated using (
  id=(select auth.uid()) or intern_x_private.is_role('admin') or intern_x_private.in_cohort(id) or intern_x_private.has_applicant(id));
create policy student_edit on public.profiles for update to authenticated
  using(id=(select auth.uid()) and role='student') with check(id=(select auth.uid()) and role='student');
create policy job_read on public.opportunities for select to authenticated using (
  intern_x_private.is_role('admin') or intern_x_private.owns_job(id) or intern_x_private.related_job(id)
  or ((intern_x_private.is_role('student') or intern_x_private.is_role('faculty')) and intern_x_private.live_job(id)));
create policy partner_create on public.opportunities for insert to authenticated with check(
  intern_x_private.is_role('recruiter') and recruiter_id=(select auth.uid()) and status='pending' and deadline >= (now() at time zone 'Asia/Kolkata')::date);
create policy partner_edit on public.opportunities for update to authenticated using (
  intern_x_private.owns_job(id) and status='pending') with check(recruiter_id=(select auth.uid()) and status='pending');
create policy application_read on public.applications for select to authenticated using (
  student_id=(select auth.uid()) or intern_x_private.is_role('admin') or intern_x_private.in_cohort(student_id)
  or (intern_x_private.owns_job(opportunity_id) and status<>'withdrawn'));
create policy exam_read on public.assessments for select to authenticated using (
  student_id=(select auth.uid()) or intern_x_private.is_role('admin') or intern_x_private.in_cohort(student_id));
create policy drive_read on public.drives for select to authenticated using (
  intern_x_private.is_role('student') or intern_x_private.is_role('recruiter') or intern_x_private.is_role('faculty') or intern_x_private.is_role('admin'));
create policy drive_admin on public.drives for all to authenticated using(intern_x_private.is_role('admin')) with check(intern_x_private.is_role('admin'));
create policy saved_read on public.bookmarks for select to authenticated using (student_id=(select auth.uid()) or intern_x_private.is_role('admin'));
create policy saved_create on public.bookmarks for insert to authenticated with check (
  student_id=(select auth.uid()) and intern_x_private.is_role('student') and intern_x_private.live_job(opportunity_id));
create policy saved_remove on public.bookmarks for delete to authenticated using(student_id=(select auth.uid()));

-- Only narrow, checked transitions can change verification, screening, or decisions.
create function public.verify_profile(target uuid, approved boolean) returns void language plpgsql security definer set search_path='' as $$
declare p public.profiles;
begin
  select * into strict p from public.profiles where id=target for update;
  if p.role='admin' or not (intern_x_private.is_role('admin') or intern_x_private.in_cohort(target)) then raise exception 'Verification not permitted'; end if;
  if approved and p.role='faculty' and trim(p.department)='' then raise exception 'Missing department'; end if;
  if approved and p.role='student' and (trim(p.degree)='' or trim(p.department)='' or p.cgpa is null or p.graduation_year is null)
  then raise exception 'Academic record incomplete'; end if;
  update public.profiles set verified=approved where id=target;
  if not approved and p.role='recruiter' then
    update public.opportunities set status='closed' where recruiter_id=target and status='open';
  end if;
end $$;
create function public.moderate_job(job_id uuid, decision text) returns void language plpgsql security definer set search_path='' as $$
declare j public.opportunities;
begin
  select * into strict j from public.opportunities where id=job_id for update;
  if not (intern_x_private.is_role('admin') or (intern_x_private.owns_job(job_id) and decision='closed')) then raise exception 'Not permitted'; end if;
  if decision not in ('open','closed','rejected') then raise exception 'Invalid decision'; end if;
  if decision='open' and (j.deadline < (now() at time zone 'Asia/Kolkata')::date or not exists(
    select from public.profiles where id=j.recruiter_id and verified and role='recruiter')) then raise exception 'Verify the recruiter and check the deadline'; end if;
  update public.opportunities set status=decision where id=job_id;
end $$;
create function public.change_application(app_id uuid, decision text, interview_time timestamptz default null)
returns void language plpgsql security definer set search_path='' as $$
declare a public.applications;
begin
  select * into strict a from public.applications where id=app_id for update;
  if a.status in ('withdrawn','rejected','placed') then raise exception 'Application is final'; end if;
  if a.student_id=auth.uid() and intern_x_private.is_role('student') then
    if decision<>'withdrawn' then raise exception 'Only withdrawal is permitted'; end if;
  elsif intern_x_private.owns_job(a.opportunity_id) or intern_x_private.is_role('admin') then
    if decision not in ('shortlisted','rejected','interview','placed') then raise exception 'Invalid decision'; end if;
    if decision='interview' and (interview_time is null or interview_time<=now()) then raise exception 'Choose a future interview time'; end if;
  else raise exception 'Not permitted'; end if;
  update public.applications set status=decision,interview_at=case when decision='interview' then interview_time end where id=app_id;
end $$;

-- These RPCs run only under a server credential. The server derives actor from Auth.
create function public.ai_budget(actor uuid) returns boolean language plpgsql security definer set search_path='' as $$
declare n int;
begin
  insert into intern_x_private.ai_usage as u values(actor,date_trunc('hour',now()),1)
  on conflict(user_id) do update set requests=case when u.window_start=excluded.window_start then u.requests+1 else 1 end,
    window_start=excluded.window_start returning requests into n;
  return n<=30;
end $$;
create function public.submit_screened(actor uuid, job_id uuid, pdf text, feedback jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare p public.profiles; j public.opportunities; result uuid;
begin
  select * into strict p from public.profiles where id=actor for share;
  select * into strict j from public.opportunities where id=job_id for share;
  if p.role<>'student' or not p.verified or p.cgpa is null or p.cgpa<j.min_cgpa then raise exception 'Check academic verification and CGPA eligibility'; end if;
  if not intern_x_private.live_job(job_id) then raise exception 'Listing is no longer open'; end if;
  if pdf is null or p.resume_url is distinct from pdf then raise exception 'Resume changed. Try again'; end if;
  insert into public.applications(opportunity_id,student_id,ats_score,ai_feedback_json,resume_path)
  values(job_id,actor,(feedback->>'score')::int,feedback,pdf) returning id into result;
  return result;
end $$;
create function public.save_assessment(actor uuid, job_id uuid, questions jsonb, answers smallint[])
returns uuid language plpgsql security definer set search_path='' as $$
declare result uuid;
begin
  if not intern_x_private.live_job(job_id) or not exists(select 1 from public.profiles where id=actor and role='student') then raise exception 'Check student or listing'; end if;
  if cardinality(answers)<>jsonb_array_length(questions) then raise exception 'Invalid answer key'; end if;
  insert into public.assessments(student_id,opportunity_id,questions_json) values(actor,job_id,questions) returning id into result;
  insert into intern_x_private.answer_keys values(result,answers);
  return result;
end $$;
create function public.grade_assessment(actor uuid, quiz_id uuid, choices smallint[])
returns int language plpgsql security definer set search_path='' as $$
declare correct smallint[]; total int;
begin
  select k.answers into strict correct from public.assessments q join intern_x_private.answer_keys k on k.assessment_id=q.id
    where q.id=quiz_id and q.student_id=actor and q.completed_at is null for update of q;
  if choices is null or cardinality(choices)<>cardinality(correct) then raise exception 'Incomplete attempt'; end if;
  select round(100.0*count(*)/cardinality(correct))::int into total from generate_subscripts(correct,1) i where choices[i]=correct[i];
  update public.assessments set score=total,completed_at=now() where id=quiz_id;
  return total;
end $$;

revoke all on all functions in schema intern_x_private from public,anon,authenticated;
grant execute on function intern_x_private.is_role(text),intern_x_private.in_cohort(uuid),intern_x_private.owns_job(uuid),intern_x_private.has_applicant(uuid),intern_x_private.related_job(uuid),intern_x_private.live_job(uuid) to authenticated;
revoke all on function public.verify_profile(uuid,boolean),public.moderate_job(uuid,text),public.change_application(uuid,text,timestamptz) from public,anon,authenticated;
grant execute on function public.verify_profile(uuid,boolean),public.moderate_job(uuid,text),public.change_application(uuid,text,timestamptz) to authenticated;
revoke all on function public.ai_budget(uuid),public.submit_screened(uuid,uuid,text,jsonb),public.save_assessment(uuid,uuid,jsonb,smallint[]),public.grade_assessment(uuid,uuid,smallint[]) from public,anon,authenticated;
grant execute on function public.ai_budget(uuid),public.submit_screened(uuid,uuid,text,jsonb),public.save_assessment(uuid,uuid,jsonb,smallint[]),public.grade_assessment(uuid,uuid,smallint[]) to service_role;

-- No public URLs, no overwrites. Each submission references an immutable PDF version.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('resumes','resumes',false,5242880,array['application/pdf'])
on conflict(id) do update set public=false,file_size_limit=5242880,allowed_mime_types=array['application/pdf'];
create policy upload_own_pdf on storage.objects for insert to authenticated with check (
  bucket_id='resumes' and intern_x_private.is_role('student') and name ~ ('^'||(select auth.uid())::text||'/[0-9a-f-]{36}[.]pdf$'));
create policy read_resume on storage.objects for select to authenticated using (
  bucket_id='resumes' and (split_part(name,'/',1)=(select auth.uid())::text or intern_x_private.is_role('admin')
  or (intern_x_private.is_role('recruiter') and exists(select 1 from public.applications a
    where a.resume_path=storage.objects.name and a.status<>'withdrawn' and intern_x_private.owns_job(a.opportunity_id)))));
commit;

