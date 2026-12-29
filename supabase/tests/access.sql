-- Run as migration owner in a disposable project after the migration.
-- Every fixture rolls back, including simulated storage metadata.
begin;
insert into auth.users (id,email,raw_user_meta_data)
select ('10000000-0000-4000-8000-00000000000'||n)::uuid,'test'||n||'@internx.invalid',
 jsonb_build_object('full_name','Test '||n,'role',r,'department',case when n=2 then 'ECE' else 'CSE' end,'verified',true)
from (values(1,'student'),(2,'student'),(3,'faculty'),(4,'recruiter'),(5,'recruiter'),(6,'admin'),(7,'admin')) u(n,r);
do $$begin
  assert (select role='student' and not verified from public.profiles where id='10000000-0000-4000-8000-000000000007'), 'Metadata escalation';
end$$;
update public.profiles set role='admin',verified=true where id='10000000-0000-4000-8000-000000000006';
set local role authenticated;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000004';
do $$begin
  begin
    insert into public.opportunities(title,company,type,required_skills,description,deadline)
    values('Developer','Demo','Placement',array['SQL'],'Test listing for SQL engineers',current_date+7);
    raise exception 'Pending recruiter posted';
  exception when insufficient_privilege then null;end;
end$$;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000006';
select public.verify_profile('10000000-0000-4000-8000-000000000003',true);
select public.verify_profile('10000000-0000-4000-8000-000000000004',true);
select public.verify_profile('10000000-0000-4000-8000-000000000005',true);
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000004';
insert into public.opportunities(title,company,type,required_skills,description,deadline)
values('Developer','InternX Test Company','Placement',array['SQL'],'Test listing for SQL engineers',current_date+7);
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000006';
select public.moderate_job(id,'open') from public.opportunities where company='InternX Test Company';
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000001';
do $$begin
  assert (select count(*) from public.profiles)=1,'Cross-student profile read';
  begin
    update public.profiles set verified=true where id=auth.uid();
    raise exception 'Self verification';
  exception when insufficient_privilege then null;end;
  begin
    update public.profiles set role='admin' where id=auth.uid();
    raise exception 'Role escalation';
  exception when insufficient_privilege then null;end;
  begin
    update public.profiles set skills=array['SQL',null] where id=auth.uid();
    raise exception 'Accepted null skill';
  exception when check_violation then null;end;
  begin
    perform public.ai_budget(auth.uid());
    raise exception 'Client called server procedure';
  exception when insufficient_privilege then null;end;
  begin
    update public.applications set ats_score=100;
    raise exception 'Client wrote scores';
  exception when insufficient_privilege then null;end;
  begin
    perform * from intern_x_private.answer_keys;
    raise exception 'Student read private keys';
  exception when insufficient_privilege then null;end;
end$$;
update public.profiles set degree='B.Tech',cgpa=8.5,graduation_year=2030,resume_url=auth.uid()::text||'/10000000-0000-4000-8000-000000000001.pdf'
where id=auth.uid();
insert into storage.objects(bucket_id,name) select 'resumes',resume_url from public.profiles where id=auth.uid();
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000003';
do $$begin
  assert not exists(select 1 from public.profiles where id='10000000-0000-4000-8000-000000000002'),'Cross-department student';
  assert not exists(select 1 from storage.objects where bucket_id='resumes'),'Faculty saw private resume';
  perform public.verify_profile('10000000-0000-4000-8000-000000000001',true);
end$$;
reset role;
set local role service_role;
do $$declare student uuid:='10000000-0000-4000-8000-000000000001'; jid uuid; q uuid; score int;
begin
 select id into strict jid from public.opportunities where company='InternX Test Company';
 for i in 1..31 loop
   assert public.ai_budget(student)=(i<=30),'Rate limit incorrect';
 end loop;
 perform public.submit_screened(student,jid,student::text||'/'||student::text||'.pdf','{"score":81}'::jsonb);
 q:=public.save_assessment(student,jid,'[{}, {}, {}, {}, {}]'::jsonb,array[0,1,2,3,1]::smallint[]);
 score:=public.grade_assessment(student,q,array[0,1,2,3,0]::smallint[]);
 assert score=80,'Unexpected grade';
 begin
   perform public.grade_assessment(student,q,array[0,1,2,3,1]::smallint[]);
   raise exception 'Replayed grade';
 exception when no_data_found then null;end;
end$$;
reset role;
set local role authenticated;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000005';
do $$begin
 assert not exists(select 1 from public.applications where student_id='10000000-0000-4000-8000-000000000001'),'Other recruiter saw application';
 assert not exists(select 1 from public.profiles where id='10000000-0000-4000-8000-000000000001'),'Other recruiter saw applicant';
 assert not exists(select 1 from storage.objects where bucket_id='resumes'),'Other recruiter saw resume';
end$$;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000004';
do $$declare aid uuid;begin
 select id into strict aid from public.applications where student_id='10000000-0000-4000-8000-000000000001';
 assert exists(select 1 from storage.objects where bucket_id='resumes'),'Recruiter cannot see submitted resume';
 perform public.change_application(aid,'interview',now()+interval '1 day');
end$$;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000001';
do $$declare aid uuid;begin
 select id into strict aid from public.applications where status='interview';
 begin
   perform public.change_application(aid,'placed');
   raise exception 'Student made a hiring decision';
 exception when raise_exception then
   if sqlerrm<>'Only withdrawal is permitted' then raise;end if;
 end;
 perform public.change_application(aid,'withdrawn');
 update public.profiles set cgpa=9.1 where id=auth.uid();
 assert (select not verified from public.profiles where id=auth.uid()),'Academic verification not reset';
end$$;
set local request.jwt.claim.sub='10000000-0000-4000-8000-000000000004';
do $$begin
 assert not exists(select 1 from public.applications where student_id='10000000-0000-4000-8000-000000000001'),'Withdrawal did not revoke recruiter access';
 assert not exists(select 1 from storage.objects where bucket_id='resumes'),'Recruiter retained access to withdrawn resume';
end$$;
rollback;
