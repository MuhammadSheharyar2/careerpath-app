-- Update 10: campus photos are now stored inside the app (public/campus, served by Vercel and bundled in the Android APK)
-- instead of hot-linked from Wikimedia, whose thumbnails fail when not cached or when Wikimedia is slow/blocked.
-- Same verified, freely licensed photos and credits as update 9, plus Khyber Medical College. Nothing is deleted.
alter table public.universities add column if not exists image_url    text;
alter table public.universities add column if not exists image_credit text;
alter table public.universities add column if not exists image_source text;
update public.universities set image_url = '/campus/kemu.jpg' where short_name = 'KEMU' and (image_url is null or image_url like 'https://upload.wikimedia.org/%');
update public.universities set image_url = '/campus/duhs.jpg' where short_name = 'DUHS' and (image_url is null or image_url like 'https://upload.wikimedia.org/%');
update public.universities set image_url = '/campus/rmu.jpg' where short_name = 'RMU' and (image_url is null or image_url like 'https://upload.wikimedia.org/%');
update public.universities set image_url = '/campus/nmu.jpg' where short_name = 'NMU' and (image_url is null or image_url like 'https://upload.wikimedia.org/%');
update public.universities set image_url = '/campus/ned.jpg' where short_name = 'NED' and (image_url is null or image_url like 'https://upload.wikimedia.org/%');
update public.universities set image_url = '/campus/muet.jpg' where short_name = 'MUET' and (image_url is null or image_url like 'https://upload.wikimedia.org/%');
update public.universities set image_url = '/campus/uet-taxila.jpg' where short_name = 'UET Taxila' and (image_url is null or image_url like 'https://upload.wikimedia.org/%');
update public.universities set image_url = '/campus/pieas.jpg' where short_name = 'PIEAS' and (image_url is null or image_url like 'https://upload.wikimedia.org/%');
update public.universities set image_url = '/campus/air-university.jpg' where short_name = 'Air University' and (image_url is null or image_url like 'https://upload.wikimedia.org/%');
update public.universities set image_url = '/campus/bahria.jpg' where short_name = 'Bahria' and (image_url is null or image_url like 'https://upload.wikimedia.org/%');
update public.universities set image_url = '/campus/fast-islamabad.jpg' where short_name = 'FAST Islamabad' and (image_url is null or image_url like 'https://upload.wikimedia.org/%');
update public.universities set image_url = '/campus/habib.jpg' where short_name = 'Habib' and (image_url is null or image_url like 'https://upload.wikimedia.org/%');
update public.universities set image_url = '/campus/abasyn.jpg' where short_name = 'Abasyn' and (image_url is null or image_url like 'https://upload.wikimedia.org/%');
update public.universities set image_url = '/campus/qau.jpg' where short_name = 'QAU' and (image_url is null or image_url like 'https://upload.wikimedia.org/%');
update public.universities set image_url = '/campus/ucp.jpg' where short_name = 'UCP' and (image_url is null or image_url like 'https://upload.wikimedia.org/%');
update public.universities set image_url = '/campus/pu.jpg' where short_name = 'PU' and (image_url is null or image_url like 'https://upload.wikimedia.org/%');
update public.universities set image_url = '/campus/lums.jpg' where short_name = 'LUMS' and (image_url is null or image_url like 'https://upload.wikimedia.org/%');
update public.universities set image_url = '/campus/uet-lahore.jpg' where short_name = 'UET Lahore' and (image_url is null or image_url like 'https://upload.wikimedia.org/%');
update public.universities set image_url = '/campus/giki.jpg' where short_name = 'GIKI' and (image_url is null or image_url like 'https://upload.wikimedia.org/%');
update public.universities set image_url = '/campus/kmc.jpg', image_credit = 'ExoField, CC BY 4.0, via Wikimedia Commons', image_source = 'https://commons.wikimedia.org/wiki/File:Khyber_Medical_College.jpg' where short_name = 'KMC' and image_url is null;
notify pgrst, 'reload schema';
select 'update 10 (campus photos in the app) installed' as result, count(*) filter (where image_url like '/campus/%') as local_photos, count(*) filter (where image_url like 'https://%') as remote_photos, count(*) as universities from public.universities;
