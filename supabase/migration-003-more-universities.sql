-- =====================================================================
-- CareerPath – update 3: more universities (medical, engineering, IT, business)
-- Fees and merit are approximate SAMPLE values: check each university's website
-- and correct them in the app's Admin → Universities screen.
-- Safe to run more than once (skips universities that already exist).
-- =====================================================================
insert into public.universities (short_name, name, city, fee_per_year, min_merit, programs, requirements, hostel, website)
select * from (values
 -- Medical
 ('KEMU','King Edward Medical University','Lahore',70000,92,array['MBBS'],array['FSc Pre-Medical with at least 60%','MDCAT required'],true,'https://kemu.edu.pk'),
 ('AIMC','Allama Iqbal Medical College','Lahore',65000,91,array['MBBS'],array['FSc Pre-Medical with at least 60%','MDCAT required'],true,'https://aimc.edu.pk'),
 ('DUHS','Dow University of Health Sciences','Karachi',80000,89,array['MBBS','Pharm-D'],array['FSc Pre-Medical with at least 60%','MDCAT required'],true,'https://www.duhs.edu.pk'),
 ('AM College','Army Medical College (NUMS)','Rawalpindi',400000,88,array['MBBS'],array['FSc Pre-Medical with at least 60%','MDCAT required'],true,'https://numspak.edu.pk'),
 ('RMU','Rawalpindi Medical University','Rawalpindi',70000,90,array['MBBS'],array['FSc Pre-Medical with at least 60%','MDCAT required'],true,'https://www.rmur.edu.pk'),
 ('NMU','Nishtar Medical University','Multan',60000,89,array['MBBS'],array['FSc Pre-Medical with at least 60%','MDCAT required'],true,'https://nmu.edu.pk'),
 ('AKU','Aga Khan University','Karachi',2200000,85,array['MBBS'],array['FSc Pre-Medical / A-level with strong grades','AKU admission test and interview'],true,'https://www.aku.edu'),
 ('KGMC','Khyber Girls Medical College','Peshawar',60000,87,array['MBBS'],array['FSc Pre-Medical with at least 60%','MDCAT required'],true,'https://kgmc.edu.pk'),
 ('Ayub MC','Ayub Medical College','Abbottabad',60000,87,array['MBBS'],array['FSc Pre-Medical with at least 60%','MDCAT required'],true,'https://www.ayubmed.edu.pk'),
 ('Shifa','Shifa College of Medicine','Islamabad',1800000,75,array['MBBS','Pharm-D'],array['FSc Pre-Medical with at least 60%','MDCAT required'],true,'https://www.stmu.edu.pk'),
 ('PMC','Peshawar Medical College','Peshawar',1000000,70,array['MBBS'],array['FSc Pre-Medical with at least 60%','MDCAT required'],true,'https://www.pmc.edu.pk'),
 ('Riphah','Riphah International University','Islamabad',300000,60,array['MBBS','Pharm-D','BS Software Engineering','BS Computer Science','BBA'],array['Intermediate with at least 50% (60% and MDCAT for MBBS)','University admission test'],true,'https://www.riphah.edu.pk'),
 -- Engineering
 ('NED','NED University of Engineering & Technology','Karachi',100000,75,array['BS Electrical Engineering','BS Mechanical Engineering','BS Computer Science','BS Software Engineering'],array['FSc Pre-Engineering / ICS with at least 60%','NED entry test'],true,'https://www.neduet.edu.pk'),
 ('MUET','Mehran University of Engineering & Technology','Jamshoro',60000,70,array['BS Electrical Engineering','BS Mechanical Engineering','BS Software Engineering','BS Computer Science'],array['FSc Pre-Engineering with at least 60%','MUET entry test'],true,'https://www.muet.edu.pk'),
 ('UET Taxila','University of Engineering & Technology Taxila','Taxila',90000,70,array['BS Electrical Engineering','BS Mechanical Engineering','BS Software Engineering','BS Computer Science'],array['FSc Pre-Engineering with at least 60%','ECAT entry test'],true,'https://www.uettaxila.edu.pk'),
 ('PIEAS','Pakistan Institute of Engineering & Applied Sciences','Islamabad',150000,80,array['BS Electrical Engineering','BS Mechanical Engineering','BS Computer Science'],array['FSc Pre-Engineering with at least 60%','PIEAS entry test'],true,'https://www.pieas.edu.pk'),
 ('Air University','Air University','Islamabad',280000,68,array['BS Electrical Engineering','BS Mechanical Engineering','BS Computer Science','BS Software Engineering','BS Artificial Intelligence','BBA'],array['Intermediate with at least 60%','Air University admission test'],true,'https://www.au.edu.pk'),
 ('Bahria','Bahria University','Islamabad',300000,65,array['BS Electrical Engineering','BS Computer Science','BS Software Engineering','BBA','BS Accounting & Finance'],array['Intermediate with at least 50%','Bahria admission test'],true,'https://www.bahria.edu.pk'),
 ('CUST','Capital University of Science & Technology','Islamabad',250000,60,array['BS Electrical Engineering','BS Computer Science','BS Software Engineering','BBA'],array['Intermediate with at least 50%','CUST admission test'],false,'https://cust.edu.pk'),
 ('CECOS','CECOS University of IT & Emerging Sciences','Peshawar',150000,50,array['BS Electrical Engineering','BS Computer Science','BS Software Engineering','BBA'],array['Intermediate with at least 45%','University admission test'],true,'https://www.cecos.edu.pk'),
 -- IT / Computer Science
 ('ITU','Information Technology University','Lahore',200000,70,array['BS Computer Science','BS Software Engineering','BS Artificial Intelligence','BS Electrical Engineering'],array['FSc / ICS with at least 60%','ITU admission test'],true,'https://itu.edu.pk'),
 ('PUCIT','Punjab University College of Information Technology','Lahore',60000,78,array['BS Computer Science','BS Software Engineering'],array['FSc / ICS with at least 60%','PU admission test'],true,'https://pucit.edu.pk'),
 ('FAST Islamabad','FAST National University – Islamabad Campus','Islamabad',300000,72,array['BS Computer Science','BS Software Engineering','BS Artificial Intelligence','BS Electrical Engineering','BBA'],array['FSc / ICS with at least 60%','FAST admission test'],false,'https://isb.nu.edu.pk'),
 ('SZABIST','Shaheed Zulfikar Ali Bhutto Institute of Science & Technology','Karachi',400000,60,array['BS Computer Science','BS Software Engineering','BS Artificial Intelligence','BBA','BS Accounting & Finance'],array['Intermediate with at least 50%','SZABIST admission test'],false,'https://szabist.edu.pk'),
 ('Habib','Habib University','Karachi',900000,70,array['BS Computer Science','BS Electrical Engineering'],array['Intermediate / A-level with strong grades','Habib admission test and interview'],false,'https://habib.edu.pk'),
 ('Abasyn','Abasyn University','Peshawar',120000,50,array['BS Computer Science','BS Software Engineering','BBA','Pharm-D'],array['Intermediate with at least 45%','University admission test'],true,'https://abasyn.edu.pk'),
 ('QAU','Quaid-i-Azam University','Islamabad',60000,70,array['BS Computer Science','Pharm-D'],array['Intermediate with at least 60%','QAU admission test'],true,'https://qau.edu.pk'),
 -- Business
 ('IBA Sukkur','IBA Sukkur University','Sukkur',200000,60,array['BBA','BS Accounting & Finance','BS Computer Science','BS Electrical Engineering'],array['Intermediate with at least 50%','IBA Sukkur admission test'],true,'https://www.iba-suk.edu.pk'),
 ('LSE','Lahore School of Economics','Lahore',900000,65,array['BBA','BS Accounting & Finance'],array['Intermediate / A-level with at least 50%','LSE admission test'],false,'https://www.lahoreschoolofeconomics.edu.pk'),
 ('IoBM','Institute of Business Management','Karachi',500000,55,array['BBA','BS Accounting & Finance','BS Computer Science'],array['Intermediate with at least 50%','IoBM admission test'],false,'https://www.iobm.edu.pk'),
 ('UCP','University of Central Punjab','Lahore',350000,55,array['BBA','BS Accounting & Finance','BS Computer Science','BS Software Engineering','Pharm-D'],array['Intermediate with at least 50%','UCP admission test'],true,'https://ucp.edu.pk'),
 ('Hailey','Hailey College of Commerce (University of the Punjab)','Lahore',50000,70,array['BBA','BS Accounting & Finance'],array['Intermediate with at least 60%','PU admission test'],true,'https://pu.edu.pk'),
 ('PU','University of the Punjab','Lahore',50000,70,array['BS Computer Science','BS Software Engineering','Pharm-D','BBA','BS Accounting & Finance'],array['Intermediate with at least 50%','PU admission test (some programs)'],true,'https://pu.edu.pk')
) as v(short_name, name, city, fee_per_year, min_merit, programs, requirements, hostel, website)
where not exists (select 1 from public.universities u where u.short_name = v.short_name);

select count(*) as universities_now from public.universities;
