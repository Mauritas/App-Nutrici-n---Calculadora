-- Seed Data: Alimentos Argentina (ENNyS 2 / SARA 2) y Productos de Prueba con Código de Barras
INSERT INTO public.foods (name, category, brand, barcode, serving_size_g, energy_kcal, proteins_g, total_carbs_g, total_fats_g, fiber_g, sodium_mg, is_official) VALUES
-- Lácteos
('Leche Descremada UAT', 'Lácteos', 'La Serenísima', '7790070411124', 100.00, 35.00, 3.10, 4.80, 0.50, 0.00, 50.00, true),
('Yogur Bebible Descremado Frutilla', 'Lácteos', 'Yogs', '7790070522101', 100.00, 42.00, 3.50, 6.80, 0.10, 0.00, 45.00, true),
('Queso Por salut Taragüí', 'Lácteos', 'La Paulina', '7790890123456', 100.00, 240.00, 22.00, 1.50, 16.00, 0.00, 320.00, true),
('Queso Blanco Descremado', 'Lácteos', 'CasanCrem', '7790070001234', 100.00, 68.00, 8.50, 4.00, 2.00, 0.00, 110.00, true),

-- Cereales y harinas
('Avena Enrollada Integral', 'Cereales', 'Quaker', '7790040001112', 100.00, 375.00, 13.50, 67.00, 7.00, 10.00, 5.00, true),
('Arroz Integral Largo Fino', 'Cereales', 'Gallo', '7790290004321', 100.00, 350.00, 7.50, 74.00, 2.50, 4.50, 0.00, true),
('Fideos Secos Integrales Spaghetti', 'Cereales', 'Lucchetti', '7790070112233', 100.00, 345.00, 12.00, 68.00, 2.00, 6.00, 10.00, true),
('Pan Integral Multigrane', 'Panificados', 'Fargo', '7790380005544', 100.00, 245.00, 9.00, 42.00, 3.80, 6.50, 380.00, true),

-- Carnes y huevos
('Pechuga de Pollo sin Piel (Cruda)', 'Carnes', 'Granja Tres Arroyos', '7790000000011', 100.00, 110.00, 23.00, 0.00, 2.00, 0.00, 65.00, true),
('Carne Vacuna Peceto (Crudo)', 'Carnes', 'Carnicería', '7790000000022', 100.00, 128.00, 21.50, 0.00, 4.50, 0.00, 55.00, true),
('Merluza Filet (Crudo)', 'Pescados', 'Puerto', '7790000000033', 100.00, 85.00, 18.00, 0.00, 1.20, 0.00, 90.00, true),
('Huevo de Gallina entero', 'Huevos', 'Avícola', '7790000000044', 100.00, 143.00, 12.50, 0.70, 9.80, 0.00, 140.00, true),

-- Legumbres y frutos secos
('Lentejas Secas', 'Legumbres', 'La Abastadora', '7790000000055', 100.00, 320.00, 24.00, 52.00, 1.50, 15.00, 12.00, true),
('Garbanzos Secos', 'Legumbres', 'La Abastadora', '7790000000066', 100.00, 335.00, 19.00, 55.00, 6.00, 17.00, 24.00, true),
('Almendras Peladas', 'Frutos Secos', 'Natural', '7790000000077', 100.00, 579.00, 21.00, 21.50, 49.00, 12.00, 1.00, true),
('Nueces Mariposa', 'Frutos Secos', 'Natural', '7790000000088', 100.00, 654.00, 15.00, 13.50, 65.00, 6.70, 2.00, true),

-- Frutas y Verduras
('Manzana Red Deliciosa', 'Frutas', 'Verdulería', '7790000000099', 100.00, 52.00, 0.30, 13.80, 0.20, 2.40, 1.00, true),
('Banana', 'Frutas', 'Verdulería', '7790000000100', 100.00, 89.00, 1.10, 22.80, 0.30, 2.60, 1.00, true),
('Espinaca Fresca', 'Verduras', 'Verdulería', '7790000000101', 100.00, 23.00, 2.90, 3.60, 0.40, 2.20, 79.00, true),
('Zanahoria Fresca', 'Verduras', 'Verdulería', '7790000000102', 100.00, 41.00, 0.90, 9.50, 0.20, 2.80, 69.00, true)
ON CONFLICT (barcode) DO NOTHING;

