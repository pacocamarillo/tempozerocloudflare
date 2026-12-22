-- Homologar roles a admin | organizer
UPDATE membership SET role = 'admin' WHERE role = 'owner';
UPDATE membership SET role = 'organizer' WHERE role = 'staff';
UPDATE invitation SET role = 'admin' WHERE role = 'owner';
UPDATE invitation SET role = 'organizer' WHERE role = 'staff';
