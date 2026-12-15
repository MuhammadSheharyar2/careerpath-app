-- Update 13: campus images provided by the CareerPath admin (owner) for nine universities. Nothing is deleted.
-- QAU keeps the same file path (/campus/qau.jpg); the file itself was replaced with the admin's photo, so only the credit changes.
-- PUCIT: the admin provided the college logo (no campus photo yet); files named *-logo.* are shown small inside the placeholder.
update public.universities set image_credit = 'Photo provided by CareerPath admin', image_source = null where short_name = 'QAU';
update public.universities set image_url = '/campus/imsciences.jpg', image_credit = 'Photo provided by CareerPath admin', image_source = null where short_name = 'IMSciences' and image_url is null;
update public.universities set image_url = '/campus/comsats.jpg', image_credit = 'Asad Pervaiz (photo provided by CareerPath admin)', image_source = null where short_name = 'COMSATS' and image_url is null;
update public.universities set image_url = '/campus/riphah.jpg', image_credit = 'Photo provided by CareerPath admin', image_source = null where short_name = 'Riphah' and image_url is null;
update public.universities set image_url = '/campus/cecos.jpg', image_credit = 'Photo provided by CareerPath admin', image_source = null where short_name = 'CECOS' and image_url is null;
update public.universities set image_url = '/campus/pucit-logo.png', image_credit = 'Logo: Punjab University College of Information Technology', image_source = null where short_name = 'PUCIT' and image_url is null;
update public.universities set image_url = '/campus/iobm.jpg', image_credit = 'Photo provided by CareerPath admin', image_source = null where short_name = 'IoBM' and image_url is null;
update public.universities set image_url = '/campus/iba.jpg', image_credit = 'Photo provided by CareerPath admin', image_source = null where short_name = 'IBA' and image_url is null;
update public.universities set image_url = '/campus/shifa.jpg', image_credit = 'Photo provided by CareerPath admin', image_source = null where short_name = 'Shifa' and image_url is null;
notify pgrst, 'reload schema';
select 'update 13 (admin-provided photos) installed' as result, count(*) filter (where image_url like '/campus/%') as with_image, count(*) filter (where image_url is null) as placeholder, (select string_agg(short_name, ', ' order by short_name) from public.universities where image_url is null) as still_missing from public.universities;
