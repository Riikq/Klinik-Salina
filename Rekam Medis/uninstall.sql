-- Drops every module (reverse dependency order). DESTRUCTIVE.
DROP SCHEMA IF EXISTS financial     CASCADE;
DROP SCHEMA IF EXISTS documents     CASCADE;
DROP SCHEMA IF EXISTS diagnostics   CASCADE;
DROP SCHEMA IF EXISTS medication    CASCADE;
DROP SCHEMA IF EXISTS clinical      CASCADE;
DROP SCHEMA IF EXISTS administration CASCADE;
DROP SCHEMA IF EXISTS common        CASCADE;
