-- Ejecutar en la base que ya recibió datos-demo.sql.
-- Catálogo ficticio para la prueba académica. Conserva los IDs y movimientos existentes.

DROP TEMPORARY TABLE IF EXISTS catalogo_piloto;
CREATE TEMPORARY TABLE catalogo_piloto (
    sku VARCHAR(30) PRIMARY KEY,
    nombre VARCHAR(120) NOT NULL,
    lote VARCHAR(50) NOT NULL UNIQUE,
    dias_para_vencer INT NULL,
    almacen INT NOT NULL,
    sala INT NOT NULL
) DEFAULT CHARSET=utf8mb4;

INSERT INTO catalogo_piloto VALUES
('LACT-001', 'Yogurt de fresa 900 g',        'LAC-1042',   3, 24,  0),
('PANA-001', 'Pan integral 460 g',          'PAN-1044',  -1,  0,  6),
('LACT-002', 'Leche evaporada 390 g',       'LAC-2178',  75, 48, 18),
('LACT-003', 'Queso fresco 250 g',          'LAC-2203',   8, 16,  6),
('ABAR-001', 'Arroz extra 1 kg',            'ABA-3185', 180, 60, 22),
('ABAR-002', 'Fideos spaghetti 500 g',      'ABA-3220', 150, 36, 14),
('ABAR-003', 'Aceite vegetal 900 ml',       'ABA-3246', 120, 24, 12),
('ABAR-004', 'Atún en agua 170 g',          'ABA-3291', 240, 40, 16),
('SNAC-001', 'Galletas de soda 6 unidades', 'SNA-4056',  12, 32, 20),
('BEBI-001', 'Agua sin gas 625 ml',         'BEB-5129', 210, 72, 24),
('REFR-001', 'Jamón de pavo 200 g',         'REF-6081',   0, 10,  4),
('LIMP-001', 'Detergente en polvo 800 g',   'LIM-7105', NULL, 30, 12);

START TRANSACTION;

-- El historial conserva sus referencias porque solo cambia el código visible.
SET @piloto_yog := (SELECT id_producto FROM producto WHERE codigo = 'DEMO-YOG');
SET @piloto_pan := (SELECT id_producto FROM producto WHERE codigo = 'DEMO-PAN');
SET @piloto_lote_yog := (
    SELECT id_lote FROM lote WHERE id_producto = @piloto_yog AND codigo_lote = 'DEMO-L1042'
);
SET @piloto_lote_pan := (
    SELECT id_lote FROM lote WHERE id_producto = @piloto_pan AND codigo_lote = 'DEMO-L1044'
);

UPDATE lote SET codigo_lote = 'LAC-1042'
WHERE id_lote = @piloto_lote_yog LIMIT 1;

UPDATE lote SET codigo_lote = 'PAN-1044'
WHERE id_lote = @piloto_lote_pan LIMIT 1;

UPDATE producto SET codigo = 'LACT-001', nombre = 'Yogurt de fresa 900 g'
WHERE id_producto = @piloto_yog LIMIT 1;

UPDATE producto SET codigo = 'PANA-001', nombre = 'Pan integral 460 g'
WHERE id_producto = @piloto_pan LIMIT 1;


INSERT INTO producto (codigo, nombre, unidad)
SELECT c.sku, c.nombre, 'unidad'
FROM catalogo_piloto c
WHERE NOT EXISTS (SELECT 1 FROM producto p WHERE p.codigo = c.sku);

INSERT INTO lote (id_producto, codigo_lote, fecha_ingreso, fecha_vencimiento)
SELECT p.id_producto, c.lote,
       CASE WHEN c.dias_para_vencer < 0 THEN CURRENT_DATE - INTERVAL 8 DAY ELSE CURRENT_DATE END,
       DATE_ADD(CURRENT_DATE, INTERVAL c.dias_para_vencer DAY)
FROM catalogo_piloto c
JOIN producto p ON p.codigo = c.sku
WHERE NOT EXISTS (
    SELECT 1 FROM lote l WHERE l.id_producto = p.id_producto AND l.codigo_lote = c.lote
);

INSERT INTO existencia (id_lote, ubicacion, cantidad)
SELECT l.id_lote, u.ubicacion,
       CASE WHEN u.ubicacion = 'ALMACEN' THEN c.almacen ELSE c.sala END
FROM catalogo_piloto c
JOIN producto p ON p.codigo = c.sku
JOIN lote l ON l.id_producto = p.id_producto AND l.codigo_lote = c.lote
CROSS JOIN (SELECT 'ALMACEN' AS ubicacion UNION ALL SELECT 'SALA') u
WHERE NOT EXISTS (
    SELECT 1 FROM existencia e WHERE e.id_lote = l.id_lote AND e.ubicacion = u.ubicacion
);

COMMIT;

SELECT p.codigo, p.nombre, l.codigo_lote, l.fecha_vencimiento,
       COALESCE(a.cantidad, 0) AS almacen, COALESCE(s.cantidad, 0) AS sala
FROM catalogo_piloto c
JOIN producto p ON p.codigo = c.sku
JOIN lote l ON l.id_producto = p.id_producto AND l.codigo_lote = c.lote
LEFT JOIN existencia a ON a.id_lote = l.id_lote AND a.ubicacion = 'ALMACEN'
LEFT JOIN existencia s ON s.id_lote = l.id_lote AND s.ubicacion = 'SALA'
ORDER BY p.nombre;

DROP TEMPORARY TABLE catalogo_piloto;
