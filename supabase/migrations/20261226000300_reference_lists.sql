-- Reference lists used by search filters and listing submissions. These are labels, not data about
-- any real provider.
insert into directory.specialty (code, name_en, name_hi) values
  ('general_medicine', 'General medicine', 'सामान्य चिकित्सा'),
  ('paediatrics', 'Paediatrics', 'बाल रोग'),
  ('gynaecology', 'Obstetrics and gynaecology', 'प्रसूति एवं स्त्री रोग'),
  ('orthopaedics', 'Orthopaedics', 'हड्डी रोग'),
  ('cardiology', 'Cardiology', 'हृदय रोग'),
  ('dermatology', 'Dermatology', 'त्वचा रोग'),
  ('ophthalmology', 'Ophthalmology', 'नेत्र रोग'),
  ('ent', 'Ear, nose and throat', 'कान, नाक और गला'),
  ('dentistry', 'Dentistry', 'दंत चिकित्सा'),
  ('neurology', 'Neurology', 'तंत्रिका रोग'),
  ('psychiatry', 'Psychiatry', 'मनोरोग'),
  ('urology', 'Urology', 'मूत्र रोग')
on conflict (code) do nothing;

insert into directory.treatment (code, name_en, name_hi) values
  ('vaccination', 'Vaccination', 'टीकाकरण'),
  ('dialysis', 'Dialysis', 'डायलिसिस'),
  ('physiotherapy', 'Physiotherapy', 'फिजियोथेरेपी'),
  ('cataract_surgery', 'Cataract surgery', 'मोतियाबिंद सर्जरी'),
  ('maternity', 'Maternity care', 'प्रसव देखभाल'),
  ('generic_medicines', 'Generic medicines', 'जेनेरिक दवाएँ')
on conflict (code) do nothing;
