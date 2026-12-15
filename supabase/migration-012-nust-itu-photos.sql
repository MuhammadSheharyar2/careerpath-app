-- Update 12: campus photos for NUST (main office building) and ITU (Arfa Software Technology Park, where ITU is based),
-- stored in the app (public/campus). Freely licensed, credited, checked by eye. Nothing is deleted.
update public.universities set image_url = '/campus/nust.jpg', image_credit = 'Knowfahad, CC BY-SA 4.0, via Wikimedia Commons', image_source = 'https://commons.wikimedia.org/wiki/File:NUST_MainOffice.png' where short_name = 'NUST' and image_url is null;
update public.universities set image_url = '/campus/itu.jpg', image_credit = 'Arfa Software Technology Park (ITU campus) — Toafzaal, CC BY-SA 4.0, via Wikimedia Commons', image_source = 'https://commons.wikimedia.org/wiki/File:Arfa_Software_Technology_Park,_Lahore.jpg' where short_name = 'ITU' and image_url is null;
notify pgrst, 'reload schema';
select 'update 12 (NUST and ITU photos) installed' as result, count(*) filter (where image_url like '/campus/%') as with_photo, count(*) filter (where image_url is null) as placeholder, (select string_agg(short_name, ', ' order by short_name) from public.universities where image_url is null) as still_missing from public.universities;
