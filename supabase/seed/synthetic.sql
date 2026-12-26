-- SYNTHETIC DATA. Every doctor, hospital and address below is made up.
-- For local development and tests only. The API refuses to show it in production.

insert into directory.provider (id, type, name_en, name_hi, languages, is_synthetic) values
  ('00000000-0000-4000-8000-000000001001', 'doctor', 'Sample Doctor Alpha', 'नमूना डॉक्टर अल्फ़ा', array['en', 'hi'], true)
on conflict (id) do nothing;
insert into directory.site (id, provider_id, name_en, name_hi, address_en, address_hi, city_code, city_en, city_hi, location, government, phone, verification_state, last_verified_at, is_synthetic) values
  ('00000000-0000-4000-8000-000000002001', '00000000-0000-4000-8000-000000001001', 'Sample Doctor Alpha, main site', 'नमूना डॉक्टर अल्फ़ा, मुख्य स्थान', '1 Sample Road, Varanasi', '1 नमूना मार्ग, वाराणसी', 'varanasi', 'Varanasi', 'वाराणसी', st_setsrid(st_makepoint(82.9769, 25.3216), 4326)::geography, false, null, 'verified', timestamptz '2026-12-01 10:00:00+00', true)
on conflict (id) do nothing;
insert into directory.service (site_id, specialty_code, valid_from) values ('00000000-0000-4000-8000-000000002001', 'general_medicine', date '2026-01-01')
on conflict do nothing;
insert into directory.site_treatment (site_id, treatment_code) values ('00000000-0000-4000-8000-000000002001', 'vaccination') on conflict do nothing;

insert into directory.provider (id, type, name_en, name_hi, languages, is_synthetic) values
  ('00000000-0000-4000-8000-000000001002', 'doctor', 'Sample Doctor Beta', 'नमूना डॉक्टर बीटा', array['hi'], true)
on conflict (id) do nothing;
insert into directory.site (id, provider_id, name_en, name_hi, address_en, address_hi, city_code, city_en, city_hi, location, government, phone, verification_state, last_verified_at, is_synthetic) values
  ('00000000-0000-4000-8000-000000002002', '00000000-0000-4000-8000-000000001002', 'Sample Doctor Beta, main site', 'नमूना डॉक्टर बीटा, मुख्य स्थान', '2 Sample Road, Varanasi', '2 नमूना मार्ग, वाराणसी', 'varanasi', 'Varanasi', 'वाराणसी', st_setsrid(st_makepoint(82.9799, 25.3256), 4326)::geography, false, null, 'verified', timestamptz '2026-12-02 10:00:00+00', true)
on conflict (id) do nothing;
insert into directory.service (site_id, specialty_code, valid_from) values ('00000000-0000-4000-8000-000000002002', 'paediatrics', date '2026-01-01')
on conflict do nothing;
insert into directory.site_treatment (site_id, treatment_code) values ('00000000-0000-4000-8000-000000002002', 'vaccination') on conflict do nothing;

insert into directory.provider (id, type, name_en, name_hi, languages, is_synthetic) values
  ('00000000-0000-4000-8000-000000001003', 'hospital', 'Sample District Hospital', 'नमूना ज़िला अस्पताल', array['en', 'hi'], true)
on conflict (id) do nothing;
insert into directory.site (id, provider_id, name_en, name_hi, address_en, address_hi, city_code, city_en, city_hi, location, government, phone, verification_state, last_verified_at, is_synthetic) values
  ('00000000-0000-4000-8000-000000002003', '00000000-0000-4000-8000-000000001003', 'Sample District Hospital, main site', 'नमूना ज़िला अस्पताल, मुख्य स्थान', '3 Sample Road, Varanasi', '3 नमूना मार्ग, वाराणसी', 'varanasi', 'Varanasi', 'वाराणसी', st_setsrid(st_makepoint(82.9829, 25.3296), 4326)::geography, true, null, 'verified', timestamptz '2026-12-03 10:00:00+00', true)
on conflict (id) do nothing;
insert into directory.service (site_id, specialty_code, valid_from) values ('00000000-0000-4000-8000-000000002003', 'general_medicine', date '2026-01-01')
on conflict do nothing;
insert into directory.service (site_id, specialty_code, valid_from) values ('00000000-0000-4000-8000-000000002003', 'gynaecology', date '2026-01-01')
on conflict do nothing;
insert into directory.service (site_id, specialty_code, valid_from) values ('00000000-0000-4000-8000-000000002003', 'orthopaedics', date '2026-01-01')
on conflict do nothing;
insert into directory.site_treatment (site_id, treatment_code) values ('00000000-0000-4000-8000-000000002003', 'dialysis') on conflict do nothing;
insert into directory.site_treatment (site_id, treatment_code) values ('00000000-0000-4000-8000-000000002003', 'vaccination') on conflict do nothing;

insert into directory.provider (id, type, name_en, name_hi, languages, is_synthetic) values
  ('00000000-0000-4000-8000-000000001004', 'phc', 'Sample Primary Health Centre', 'नमूना प्राथमिक स्वास्थ्य केंद्र', array['hi'], true)
on conflict (id) do nothing;
insert into directory.site (id, provider_id, name_en, name_hi, address_en, address_hi, city_code, city_en, city_hi, location, government, phone, verification_state, last_verified_at, is_synthetic) values
  ('00000000-0000-4000-8000-000000002004', '00000000-0000-4000-8000-000000001004', 'Sample Primary Health Centre, main site', 'नमूना प्राथमिक स्वास्थ्य केंद्र, मुख्य स्थान', '4 Sample Road, Varanasi', '4 नमूना मार्ग, वाराणसी', 'varanasi', 'Varanasi', 'वाराणसी', st_setsrid(st_makepoint(82.9859, 25.3336), 4326)::geography, true, null, 'verified', timestamptz '2026-12-04 10:00:00+00', true)
on conflict (id) do nothing;
insert into directory.service (site_id, specialty_code, valid_from) values ('00000000-0000-4000-8000-000000002004', 'general_medicine', date '2026-01-01')
on conflict do nothing;
insert into directory.site_treatment (site_id, treatment_code) values ('00000000-0000-4000-8000-000000002004', 'vaccination') on conflict do nothing;

insert into directory.provider (id, type, name_en, name_hi, languages, is_synthetic) values
  ('00000000-0000-4000-8000-000000001005', 'jan_aushadhi', 'Sample Jan Aushadhi Kendra', 'नमूना जन औषधि केंद्र', array['hi'], true)
on conflict (id) do nothing;
insert into directory.site (id, provider_id, name_en, name_hi, address_en, address_hi, city_code, city_en, city_hi, location, government, phone, verification_state, last_verified_at, is_synthetic) values
  ('00000000-0000-4000-8000-000000002005', '00000000-0000-4000-8000-000000001005', 'Sample Jan Aushadhi Kendra, main site', 'नमूना जन औषधि केंद्र, मुख्य स्थान', '5 Sample Road, Varanasi', '5 नमूना मार्ग, वाराणसी', 'varanasi', 'Varanasi', 'वाराणसी', st_setsrid(st_makepoint(82.9889, 25.3376), 4326)::geography, true, null, 'verified', timestamptz '2026-12-05 10:00:00+00', true)
on conflict (id) do nothing;
insert into directory.service (site_id, specialty_code, valid_from) values ('00000000-0000-4000-8000-000000002005', 'general_medicine', date '2026-01-01')
on conflict do nothing;
insert into directory.site_treatment (site_id, treatment_code) values ('00000000-0000-4000-8000-000000002005', 'generic_medicines') on conflict do nothing;

insert into directory.provider (id, type, name_en, name_hi, languages, is_synthetic) values
  ('00000000-0000-4000-8000-000000001006', 'clinic', 'Sample Skin Clinic', 'नमूना त्वचा क्लिनिक', array['en', 'hi'], true)
on conflict (id) do nothing;
insert into directory.site (id, provider_id, name_en, name_hi, address_en, address_hi, city_code, city_en, city_hi, location, government, phone, verification_state, last_verified_at, is_synthetic) values
  ('00000000-0000-4000-8000-000000002006', '00000000-0000-4000-8000-000000001006', 'Sample Skin Clinic, main site', 'नमूना त्वचा क्लिनिक, मुख्य स्थान', '6 Sample Road, Lucknow', '6 नमूना मार्ग, लखनऊ', 'lucknow', 'Lucknow', 'लखनऊ', st_setsrid(st_makepoint(80.9642, 26.8707), 4326)::geography, false, null, 'verified', timestamptz '2026-12-06 10:00:00+00', true)
on conflict (id) do nothing;
insert into directory.service (site_id, specialty_code, valid_from) values ('00000000-0000-4000-8000-000000002006', 'dermatology', date '2026-01-01')
on conflict do nothing;

insert into directory.provider (id, type, name_en, name_hi, languages, is_synthetic) values
  ('00000000-0000-4000-8000-000000001007', 'hospital', 'Sample Heart Hospital', 'नमूना हृदय अस्पताल', array['en', 'hi', 'ur'], true)
on conflict (id) do nothing;
insert into directory.site (id, provider_id, name_en, name_hi, address_en, address_hi, city_code, city_en, city_hi, location, government, phone, verification_state, last_verified_at, is_synthetic) values
  ('00000000-0000-4000-8000-000000002007', '00000000-0000-4000-8000-000000001007', 'Sample Heart Hospital, main site', 'नमूना हृदय अस्पताल, मुख्य स्थान', '7 Sample Road, Lucknow', '7 नमूना मार्ग, लखनऊ', 'lucknow', 'Lucknow', 'लखनऊ', st_setsrid(st_makepoint(80.9672, 26.8747), 4326)::geography, false, null, 'verified', timestamptz '2026-12-07 10:00:00+00', true)
on conflict (id) do nothing;
insert into directory.service (site_id, specialty_code, valid_from) values ('00000000-0000-4000-8000-000000002007', 'cardiology', date '2026-01-01')
on conflict do nothing;
insert into directory.site_treatment (site_id, treatment_code) values ('00000000-0000-4000-8000-000000002007', 'physiotherapy') on conflict do nothing;

insert into directory.provider (id, type, name_en, name_hi, languages, is_synthetic) values
  ('00000000-0000-4000-8000-000000001008', 'chc', 'Sample Community Health Centre', 'नमूना सामुदायिक स्वास्थ्य केंद्र', array['hi'], true)
on conflict (id) do nothing;
insert into directory.site (id, provider_id, name_en, name_hi, address_en, address_hi, city_code, city_en, city_hi, location, government, phone, verification_state, last_verified_at, is_synthetic) values
  ('00000000-0000-4000-8000-000000002008', '00000000-0000-4000-8000-000000001008', 'Sample Community Health Centre, main site', 'नमूना सामुदायिक स्वास्थ्य केंद्र, मुख्य स्थान', '8 Sample Road, Lucknow', '8 नमूना मार्ग, लखनऊ', 'lucknow', 'Lucknow', 'लखनऊ', st_setsrid(st_makepoint(80.9702, 26.8787), 4326)::geography, true, null, 'verified', timestamptz '2026-12-08 10:00:00+00', true)
on conflict (id) do nothing;
insert into directory.service (site_id, specialty_code, valid_from) values ('00000000-0000-4000-8000-000000002008', 'general_medicine', date '2026-01-01')
on conflict do nothing;
insert into directory.service (site_id, specialty_code, valid_from) values ('00000000-0000-4000-8000-000000002008', 'dentistry', date '2026-01-01')
on conflict do nothing;
insert into directory.site_treatment (site_id, treatment_code) values ('00000000-0000-4000-8000-000000002008', 'vaccination') on conflict do nothing;

insert into directory.provider (id, type, name_en, name_hi, languages, is_synthetic) values
  ('00000000-0000-4000-8000-000000001009', 'doctor', 'Sample Doctor Gamma', 'नमूना डॉक्टर गामा', array['en', 'mr', 'hi'], true)
on conflict (id) do nothing;
insert into directory.site (id, provider_id, name_en, name_hi, address_en, address_hi, city_code, city_en, city_hi, location, government, phone, verification_state, last_verified_at, is_synthetic) values
  ('00000000-0000-4000-8000-000000002009', '00000000-0000-4000-8000-000000001009', 'Sample Doctor Gamma, main site', 'नमूना डॉक्टर गामा, मुख्य स्थान', '9 Sample Road, Pune', '9 नमूना मार्ग, पुणे', 'pune', 'Pune', 'पुणे', st_setsrid(st_makepoint(73.8837, 18.5564), 4326)::geography, false, null, 'verified', timestamptz '2026-12-09 10:00:00+00', true)
on conflict (id) do nothing;
insert into directory.service (site_id, specialty_code, valid_from) values ('00000000-0000-4000-8000-000000002009', 'ophthalmology', date '2026-01-01')
on conflict do nothing;
insert into directory.site_treatment (site_id, treatment_code) values ('00000000-0000-4000-8000-000000002009', 'cataract_surgery') on conflict do nothing;

insert into directory.provider (id, type, name_en, name_hi, languages, is_synthetic) values
  ('00000000-0000-4000-8000-000000001010', 'hospital', 'Sample City Hospital', 'नमूना शहर अस्पताल', array['en', 'mr'], true)
on conflict (id) do nothing;
insert into directory.site (id, provider_id, name_en, name_hi, address_en, address_hi, city_code, city_en, city_hi, location, government, phone, verification_state, last_verified_at, is_synthetic) values
  ('00000000-0000-4000-8000-000000002010', '00000000-0000-4000-8000-000000001010', 'Sample City Hospital, main site', 'नमूना शहर अस्पताल, मुख्य स्थान', '10 Sample Road, Pune', '10 नमूना मार्ग, पुणे', 'pune', 'Pune', 'पुणे', st_setsrid(st_makepoint(73.8867, 18.5604), 4326)::geography, false, null, 'verified', timestamptz '2026-12-10 10:00:00+00', true)
on conflict (id) do nothing;
insert into directory.service (site_id, specialty_code, valid_from) values ('00000000-0000-4000-8000-000000002010', 'orthopaedics', date '2026-01-01')
on conflict do nothing;
insert into directory.service (site_id, specialty_code, valid_from) values ('00000000-0000-4000-8000-000000002010', 'general_medicine', date '2026-01-01')
on conflict do nothing;
insert into directory.site_treatment (site_id, treatment_code) values ('00000000-0000-4000-8000-000000002010', 'physiotherapy') on conflict do nothing;
insert into directory.site_treatment (site_id, treatment_code) values ('00000000-0000-4000-8000-000000002010', 'dialysis') on conflict do nothing;

insert into directory.provider (id, type, name_en, name_hi, languages, is_synthetic) values
  ('00000000-0000-4000-8000-000000001011', 'doctor', 'Sample Unverified Doctor', 'नमूना असत्यापित डॉक्टर', array['hi'], true)
on conflict (id) do nothing;
insert into directory.site (id, provider_id, name_en, name_hi, address_en, address_hi, city_code, city_en, city_hi, location, government, phone, verification_state, last_verified_at, is_synthetic) values
  ('00000000-0000-4000-8000-000000002011', '00000000-0000-4000-8000-000000001011', 'Sample Unverified Doctor, main site', 'नमूना असत्यापित डॉक्टर, मुख्य स्थान', '11 Sample Road, Varanasi', '11 नमूना मार्ग, वाराणसी', 'varanasi', 'Varanasi', 'वाराणसी', st_setsrid(st_makepoint(83.0069, 25.3616), 4326)::geography, false, null, 'pending', null, true)
on conflict (id) do nothing;
insert into directory.service (site_id, specialty_code, valid_from) values ('00000000-0000-4000-8000-000000002011', 'general_medicine', date '2026-01-01')
on conflict do nothing;

insert into directory.provider (id, type, name_en, name_hi, languages, is_synthetic) values
  ('00000000-0000-4000-8000-000000001012', 'clinic', 'Sample Revoked Clinic', 'नमूना निरस्त क्लिनिक', array['hi'], true)
on conflict (id) do nothing;
insert into directory.site (id, provider_id, name_en, name_hi, address_en, address_hi, city_code, city_en, city_hi, location, government, phone, verification_state, last_verified_at, is_synthetic) values
  ('00000000-0000-4000-8000-000000002012', '00000000-0000-4000-8000-000000001012', 'Sample Revoked Clinic, main site', 'नमूना निरस्त क्लिनिक, मुख्य स्थान', '12 Sample Road, Varanasi', '12 नमूना मार्ग, वाराणसी', 'varanasi', 'Varanasi', 'वाराणसी', st_setsrid(st_makepoint(83.0099, 25.3656), 4326)::geography, false, null, 'revoked', null, true)
on conflict (id) do nothing;
insert into directory.service (site_id, specialty_code, valid_from) values ('00000000-0000-4000-8000-000000002012', 'general_medicine', date '2026-01-01')
on conflict do nothing;
