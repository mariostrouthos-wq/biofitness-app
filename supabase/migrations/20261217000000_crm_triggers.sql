-- Νέα είδη αυτόματων μηνυμάτων. Χωριστό αρχείο: μια νέα τιμή enum δεν μπορεί να
-- χρησιμοποιηθεί στην ίδια συναλλαγή που τη δημιουργεί.
alter type public.message_trigger add value if not exists 'class_reminder';  -- offset_days = ώρες πριν το μάθημα
alter type public.message_trigger add value if not exists 'trial_followup';  -- offset_days = ημέρες μετά τη δοκιμή (leads)
alter type public.message_trigger add value if not exists 'review_request';  -- offset_days = μετά από τόσες επισκέψεις
