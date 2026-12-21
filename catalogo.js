// Base de datos de actividades, magnitudes, unidades y materiales.
// Cada magnitud sabe qué unidades ofrecer y cómo calcular la cantidad a partir de medidas.
const MAG = {
  volumen:  { label: 'Volumen', units: ['m³', 'L', 'cm³', 'yd³', 'gal'], def: 'm³',
              dims: ['Largo (m)', 'Ancho (m)', 'Alto o profundidad (m)'], base: 'm³',
              conv: { 'm³': 1, 'L': 1000, 'cm³': 1e6, 'yd³': 1.307951, 'gal': 264.172 } },
  area:     { label: 'Área', units: ['m²', 'cm²', 'ha', 'yd²'], def: 'm²',
              dims: ['Largo (m)', 'Ancho o alto (m)'], base: 'm²',
              conv: { 'm²': 1, 'cm²': 1e4, 'ha': 1e-4, 'yd²': 1.19599 } },
  longitud: { label: 'Longitud', units: ['ml', 'm', 'km', 'cm'], def: 'ml',
              dims: ['Longitud (m)'], base: 'm',
              conv: { 'ml': 1, 'm': 1, 'km': 0.001, 'cm': 100 } },
  peso:     { label: 'Peso', units: ['kg', 't', 'lb'], def: 'kg', acero: true, base: 'kg',
              conv: { 'kg': 1, 't': 0.001, 'lb': 2.20462 } },
  unidad:   { label: 'Unidades', units: ['und', 'par', 'juego', 'punto'], def: 'und' },
  viaje:    { label: 'Transporte', units: ['viaje', 'm³', 'm³·km', 't·km'], def: 'viaje' },
  tiempo:   { label: 'Tiempo', units: ['h', 'día', 'jornal', 'semana'], def: 'h' },
  global:   { label: 'Global', units: ['gl', '%'], def: 'gl' },
};

// Peso nominal de barras corrugadas (kg/m), NSR-10 C.3.5
const BARRAS = { '#2 (1/4")': 0.250, '#3 (3/8")': 0.560, '#4 (1/2")': 0.994, '#5 (5/8")': 1.552,
  '#6 (3/4")': 2.235, '#7 (7/8")': 3.042, '#8 (1")': 3.973, '#9 (1-1/8")': 5.060, '#10 (1-1/4")': 6.404 };

const CATALOGO = [
  ['Preliminares', [
    ['Localización y replanteo', 'area'], ['Descapote y limpieza del terreno', 'area'], ['Demolición de estructuras', 'volumen'],
    ['Demolición de pisos / pavimento', 'area'], ['Cerramiento provisional', 'longitud'], ['Campamento / instalaciones provisionales', 'global'],
    ['Topografía y nivelación', 'tiempo'], ['Señalización y manejo de tráfico', 'global']]],
  ['Movimiento de tierras', [
    ['Excavación manual', 'volumen'], ['Excavación mecánica', 'volumen'], ['Excavación en roca', 'volumen'],
    ['Relleno con material de sitio compactado', 'volumen'], ['Relleno con material seleccionado', 'volumen'],
    ['Relleno con recebo / afirmado', 'volumen'], ['Retiro de sobrantes (botada)', 'volumen'], ['Cargue de material', 'volumen'],
    ['Conformación y compactación de subrasante', 'area'], ['Entibado', 'area'], ['Mejoramiento de suelo', 'volumen']]],
  ['Concretos y estructura', [
    ['Concreto de limpieza (solado)', 'volumen'], ['Concreto para zapatas', 'volumen'], ['Concreto vigas de cimentación', 'volumen'],
    ['Concreto columnas', 'volumen'], ['Concreto vigas aéreas', 'volumen'], ['Concreto placa / losa', 'volumen'],
    ['Concreto muros', 'volumen'], ['Concreto escaleras', 'volumen'], ['Concreto ciclópeo', 'volumen'], ['Placa de contrapiso', 'area'],
    ['Acero de refuerzo (figurado y armado)', 'peso'], ['Malla electrosoldada', 'area'], ['Formaleta / encofrado', 'area'],
    ['Desencofrado', 'area'], ['Curado de concreto', 'area'], ['Toma de cilindros de concreto', 'unidad'], ['Anclajes / dovelas', 'unidad']]],
  ['Mampostería y acabados', [
    ['Muro en ladrillo / bloque', 'area'], ['Pañete', 'area'], ['Estuco', 'area'], ['Pintura', 'area'], ['Enchape', 'area'],
    ['Alistado de piso', 'area'], ['Piso en cerámica / porcelanato', 'area'], ['Cielo raso', 'area'], ['Cubierta', 'area'],
    ['Impermeabilización', 'area'], ['Dilataciones y sellos', 'longitud'], ['Instalación de puertas / ventanas', 'unidad']]],
  ['Redes hidrosanitarias', [
    ['Instalación de tubería', 'longitud'], ['Cama de arena / atraque', 'volumen'], ['Pozo de inspección', 'unidad'],
    ['Caja de inspección', 'unidad'], ['Sumidero', 'unidad'], ['Acometida domiciliaria', 'unidad'], ['Punto hidráulico', 'unidad'],
    ['Punto sanitario', 'unidad'], ['Prueba hidrostática / estanqueidad', 'unidad'], ['Rotura y reposición de pavimento', 'area']]],
  ['Redes eléctricas', [
    ['Salidas eléctricas', 'unidad'], ['Tubería conduit', 'longitud'], ['Cableado', 'longitud'], ['Tablero / caja de breakers', 'unidad'],
    ['Luminarias', 'unidad'], ['Puesta a tierra', 'unidad']]],
  ['Vías y pavimentos', [
    ['Subbase granular', 'volumen'], ['Base granular', 'volumen'], ['Riego de imprimación', 'area'], ['Riego de liga', 'area'],
    ['Mezcla asfáltica', 'volumen'], ['Pavimento rígido (losas)', 'volumen'], ['Bordillos / sardineles', 'longitud'], ['Cunetas', 'longitud'],
    ['Andenes', 'area'], ['Demarcación vial', 'longitud'], ['Señales verticales', 'unidad'], ['Alcantarillas / obras de drenaje', 'unidad']]],
  ['Transporte y equipos', [
    ['Transporte de materiales', 'viaje'], ['Acarreo interno', 'viaje'], ['Bombeo de agua', 'tiempo'], ['Bombeo de concreto', 'volumen'],
    ['Alquiler de equipo', 'tiempo']]],
  ['Varios', [
    ['Limpieza general de obra', 'global'], ['Aseo y retiro de escombros', 'volumen'], ['Mantenimiento de equipos', 'tiempo'],
    ['Charla / capacitación', 'tiempo'], ['Ensayos de laboratorio', 'unidad']]],
];

const MATERIALES = { 'Cemento': 'bulto', 'Arena': 'm³', 'Grava / triturado': 'm³', 'Recebo / afirmado': 'm³', 'Concreto premezclado': 'm³',
  'Acero de refuerzo': 'kg', 'Malla electrosoldada': 'und', 'Alambre negro': 'kg', 'Puntilla': 'lb', 'Ladrillo / bloque': 'und',
  'Tubería': 'ml', 'Base granular': 'm³', 'Subbase granular': 'm³', 'Madera / formaleta': 'und', 'Aditivo': 'L', 'Agua': 'L',
  'Mezcla asfáltica': 't', 'Combustible (ACPM)': 'gal', 'Geotextil': 'm²' };

const UNIDADES_MAT = ['m³', 'm²', 'ml', 'kg', 't', 'und', 'bulto', 'L', 'gal', 'lb', 'viaje', 'gl'];

const LISTAS_BASE = {
  clima: ['☀️ Soleado', '⛅ Parcial', '☁️ Nublado', '🌦️ Llovizna', '🌧️ Lluvia', '⛈️ Tormenta'],
  jornada: ['Normal', 'Parcial por lluvia', 'Suspendida por lluvia', 'Suspendida otra causa', 'Domingo / festivo', 'Sin actividad'],
  cuadrillas: ['Cuadrilla propia 1', 'Cuadrilla propia 2', 'Subcontratista estructura', 'Subcontratista redes', 'Topografía', 'SST'],
  cargos: ['Maestro de obra', 'Oficial', 'Ayudante', 'Operador', 'Conductor', 'Topógrafo', 'Cadenero', 'Inspector SST', 'Almacenista', 'Vigilante'],
  equipos: ['Retroexcavadora', 'Minicargador', 'Volqueta', 'Vibrocompactador', 'Rana / canguro', 'Mezcladora', 'Vibrador de concreto',
    'Motobomba', 'Cortadora', 'Planta eléctrica', 'Motoniveladora', 'Carrotanque'],
  estadoEquipo: ['Operativo', 'Standby', 'Varado', 'En mantenimiento', 'Sin operador'],
  calidadMat: ['Conforme', 'No conforme', 'Pendiente ensayo'],
  ensayos: ['Cilindros de concreto', 'Asentamiento (slump)', 'Densidad en campo', 'Proctor', 'CBR', 'Granulometría', 'Prueba hidrostática', 'Otro'],
  sst: ['Charla de seguridad', 'Inspección', 'Acto inseguro', 'Condición insegura', 'Casi accidente', 'Incidente', 'Accidente'],
  entidades: ['Interventoría', 'Supervisión', 'Entidad contratante', 'Diseñador', 'Comunidad', 'Proveedor', 'Otro'],
  personas: [],
  categorias: ['Transporte de materiales', 'Fletes y acarreos', 'Combustible', 'Peajes y parqueaderos', 'Materiales', 'Ferretería',
    'Herramientas', 'Alimentación', 'Viáticos / hospedaje', 'Mano de obra eventual', 'Ensayos de laboratorio', 'Elementos SST / EPP', 'Otros'],
  medios: ['Efectivo', 'Nequi', 'Daviplata', 'Transferencia', 'Tarjeta'],
};
