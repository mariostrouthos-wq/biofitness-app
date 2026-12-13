-- Τιμολόγιο / Απόδειξη: στοιχεία της εταιρείας και ΦΠΑ (οι τιμές περιλαμβάνουν ΦΠΑ).
alter table public.gym_settings
  add column legal_name text,                                    -- επωνυμία εταιρείας (π.χ. ... LTD)
  add column reg_no text,                                        -- αριθμός εγγραφής εταιρείας (ΗΕ)
  add column branch_address text,                                -- διεύθυνση γυμναστηρίου, αν διαφέρει από την έδρα
  add column vat_rate numeric(5, 2) not null default 19 check (vat_rate >= 0 and vat_rate < 100);
