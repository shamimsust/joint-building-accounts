insert into admins select id from auth.users;
set role authenticated; set test.uid='00000000-0000-0000-0000-000000000001';
insert into records(kind,id,data) values ('payments','p1','{"id":"p1","ref":"RC-1","amount":100}'),('private','M-01','{"id":"M-01","phone":"1"}'),('members','M-01','{"id":"M-01","name":"a"}');
\echo expect-error dup ref
insert into records(kind,id,data) values ('payments','p9','{"id":"p9","ref":"RC-1","amount":5}');
\echo expect-error edit ledger
update records set data = data || '{"amount":1}' where id='p1';
\echo expect-denied delete
delete from records where id='p1';
select correct_record('payments','p1','{"reason":"x"}','{"id":"p2","ref":"RC-2","amount":200}');
\echo expect-error void twice
select void_record('payments','p1','{}');
update records set data='{"id":"M-01","name":"b"}' where kind='members';
reset role; set role anon; set test.uid='';
select kind, count(*) from records group by 1 order by 1;
\echo expect-denied anon insert
insert into records(kind,id,data) values ('members','z','{"id":"z"}');
reset role; select count(*) history from record_history;
