-- Datos ficticios. Ejecutar en la base de demostración después de esquema.sql.
START TRANSACTION;

INSERT INTO producto (codigo, nombre, unidad)
VALUES ('DEMO-YOG', 'Yogurt de fresa', 'unidad'),
       ('DEMO-PAN', 'Pan integral', 'unidad')
ON DUPLICATE KEY UPDATE codigo = codigo;

INSERT INTO lote (id_producto, codigo_lote, fecha_ingreso, fecha_vencimiento)
SELECT id_producto, 'DEMO-L1042', CURRENT_DATE, CURRENT_DATE + INTERVAL 3 DAY
FROM producto WHERE codigo = 'DEMO-YOG'
ON DUPLICATE KEY UPDATE codigo_lote = codigo_lote;

INSERT INTO lote (id_producto, codigo_lote, fecha_ingreso, fecha_vencimiento)
SELECT id_producto, 'DEMO-L1044', CURRENT_DATE - INTERVAL 8 DAY, CURRENT_DATE - INTERVAL 1 DAY
FROM producto WHERE codigo = 'DEMO-PAN'
ON DUPLICATE KEY UPDATE codigo_lote = codigo_lote;

INSERT INTO existencia (id_lote, ubicacion, cantidad)
SELECT id_lote, 'ALMACEN', 24 FROM lote WHERE codigo_lote = 'DEMO-L1042'
ON DUPLICATE KEY UPDATE cantidad = cantidad;

INSERT INTO existencia (id_lote, ubicacion, cantidad)
SELECT id_lote, 'SALA', 6 FROM lote WHERE codigo_lote = 'DEMO-L1044'
ON DUPLICATE KEY UPDATE cantidad = cantidad;

INSERT INTO usuario (nombre, rol)
SELECT 'Operador de demostración', 'COLABORADOR'
WHERE NOT EXISTS (SELECT 1 FROM usuario WHERE nombre = 'Operador de demostración');

COMMIT;

SELECT id_usuario FROM usuario WHERE nombre = 'Operador de demostración' AND activo = TRUE;
