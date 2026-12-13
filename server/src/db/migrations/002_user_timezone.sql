-- IANA time zone (e.g. 'Europe/Dublin') used to format times in emails.
-- NULL = not known yet; filled from the browser at next login.
alter table users add column timezone text;
