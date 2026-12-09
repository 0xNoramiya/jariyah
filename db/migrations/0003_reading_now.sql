-- When a reader's page last reported in. The memorial page counts the readers
-- seen in the last few minutes as "reading now"; it never says who they are.
alter table progress add column seen_at timestamptz;
