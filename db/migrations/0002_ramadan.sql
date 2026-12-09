-- A Ramadan khatam lays its parts over the nights of the month. The family
-- confirms their own first day of fasting; null means an ordinary memorial.
alter table memorials add column ramadan_first_fast date;
