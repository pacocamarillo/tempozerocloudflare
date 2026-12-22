-- Tras 0013, las solicitudes pendientes con rol owner quedaron como admin.
-- Deben ser organizer para listarse y aprobarse correctamente.
UPDATE membership AS m
SET role = 'organizer'
FROM organization AS o
WHERE m.organization_id = o.id
  AND o.status = 'pending'
  AND m.role = 'admin';
