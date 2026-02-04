-- Add profile picture, GHIN, and contact information fields to profiles table
-- Run this in your Supabase SQL Editor

alter table profiles add column if not exists profile_picture_url text;
alter table profiles add column if not exists ghin_number text;
alter table profiles add column if not exists phone text;
alter table profiles add column if not exists notes text;
