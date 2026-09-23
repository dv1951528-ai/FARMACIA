from pathlib import Path
from datetime import datetime, timezone
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_CELL_VERTICAL_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'FarmaCare_Plan_de_Gestion_v1.0.docx'
doc = Document()
sec = doc.sections[0]
sec.page_width, sec.page_height = Inches(8.5), Inches(11)
sec.top_margin, sec.bottom_margin = Inches(.72), Inches(.65)
sec.left_margin = sec.right_margin = Inches(.72)
sec.header_distance = sec.footer_distance = Inches(.30)
for name in ['Normal', 'Title', 'Subtitle', 'Heading 1', 'Heading 2', 'Heading 3']:
    s = doc.styles[name]
    s.font.name = 'Calibri'
    s.font.color.rgb = RGBColor(0, 0, 0)
    s.paragraph_format.widow_control = True
doc.styles['Normal'].font.size = Pt(11)
doc.styles['Normal'].paragraph_format.space_after = Pt(7)
doc.styles['Normal'].paragraph_format.line_spacing = 1.08
for name, size in [('Title', 28), ('Subtitle', 14), ('Heading 1', 19), ('Heading 2', 12.5)]:
    doc.styles[name].font.size = Pt(size)
    doc.styles[name].paragraph_format.space_before = Pt(10)
    doc.styles[name].paragraph_format.space_after = Pt(8)
doc.styles['Title'].font.bold = True
doc.styles['Heading 1'].font.bold = True
doc.styles['Heading 2'].font.bold = True
doc.styles['Subtitle'].font.italic = False
for style in doc.styles:
    for border in list(style.element.iter(qn('w:pBdr'))):
        border.getparent().remove(border)
    for spacing in list(style.element.iter(qn('w:spacing'))):
        if spacing.getparent().tag == qn('w:rPr'):
            spacing.getparent().remove(spacing)
lang = OxmlElement('w:lang')
lang.set(qn('w:val'), 'es-MX')
doc.styles['Normal'].element.get_or_add_rPr().append(lang)
sec.different_first_page_header_footer = True
h = sec.header.paragraphs[0]
h.text = 'FARMACARE  |  PLAN DE GESTIÓN DEL PROYECTO'
h.runs[0].font.size = Pt(8)
h.runs[0].font.color.rgb = RGBColor(0, 0, 0)
f = sec.footer.paragraphs[0]
f.alignment = WD_ALIGN_PARAGRAPH.RIGHT
f.add_run('Unidad I  ·  Versión 1.0  |  ').font.size = Pt(8)
field = OxmlElement('w:fldSimple'); field.set(qn('w:instr'), 'PAGE'); f._p.append(field)
doc.core_properties.title = 'FarmaCare Plan de Gestión del Proyecto v1.0'
doc.core_properties.subject = 'Evidencia final de Unidad I H3'
doc.core_properties.author = 'Mariano Sanchez Gallegos; Daniel Isaidvelazquez Martinez'
doc.core_properties.version = '1.0'
doc.core_properties.created = datetime(2026, 9, 23, tzinfo=timezone.utc)

def p(text, bold=False):
    x = doc.add_paragraph()
    x.add_run(text).bold = bold
    return x

def heading(text, level=2):
    doc.add_heading(text, level)

def page(title):
    doc.add_page_break()
    heading(title, 1)

def table(headers, rows, widths, centered=()):
    t = doc.add_table(rows=1, cols=len(headers))
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    t.autofit = False
    for col, width in zip(t.columns, widths):
        col.width = Inches(width)
    props = t._tbl.tblPr
    borders = OxmlElement('w:tblBorders')
    for edge in ['top', 'left', 'bottom', 'right', 'insideH', 'insideV']:
        el = OxmlElement('w:' + edge)
        for k, v in [('val', 'single'), ('sz', '5'), ('color', 'D9D9D9')]: el.set(qn('w:' + k), v)
        borders.append(el)
    props.append(borders)
    margins = OxmlElement('w:tblCellMar')
    for edge, n in [('top', '85'), ('bottom', '85'), ('left', '95'), ('right', '95')]:
        el = OxmlElement('w:' + edge); el.set(qn('w:w'), n); el.set(qn('w:type'), 'dxa'); margins.append(el)
    props.append(margins)
    for idx, values in enumerate([headers] + rows):
        row = t.rows[0] if idx == 0 else t.add_row()
        trp = row._tr.get_or_add_trPr()
        trp.append(OxmlElement('w:cantSplit'))
        if idx == 0: trp.append(OxmlElement('w:tblHeader'))
        for j, (cell, text, width) in enumerate(zip(row.cells, values, widths)):
            cell.width = Inches(width)
            cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
            pp = cell.paragraphs[0]
            pp.paragraph_format.space_after = Pt(0)
            pp.paragraph_format.space_before = Pt(0)
            pp.paragraph_format.line_spacing = 1.03
            if j in centered: pp.alignment = WD_ALIGN_PARAGRAPH.CENTER
            rr = pp.add_run(str(text)); rr.font.size = Pt(9.5)
            rr.bold = idx == 0
            rr.font.color.rgb = RGBColor.from_string('FFFFFF' if idx == 0 else '000000')
            shade = OxmlElement('w:shd')
            shade.set(qn('w:fill'), '24465D' if idx == 0 else ('F1F5F7' if idx % 2 == 0 else 'FFFFFF'))
            cell._tc.get_or_add_tcPr().append(shade)
    doc.add_paragraph().paragraph_format.space_after = Pt(1)
    return t

p('EVIDENCIA FINAL DE UNIDAD I', True)
p('H3  ·  Documento consolidado')
doc.add_paragraph('FarmaCare', 'Title')
doc.add_paragraph('Plan de Gestión del Proyecto', 'Subtitle')
p('Versión 1.0  |  23 de septiembre de 2026', True)
p('Sistema Distribuido de Trazabilidad y Adherencia Farmacológica')
heading('Integrantes')
p('MARIANO SANCHEZ GALLEGOS\nDANIEL ISAIDVELAZQUEZ MARTINEZ')
p('Institución, materia, grupo y docente: Por confirmar.\nFecha oficial de entrega: Por confirmar.')
heading('Propósito de la entrega')
p('Establecer una base común para gestionar el desarrollo de FarmaCare: una aplicación móvil en Flutter, un panel web en React y servicios REST con persistencia en Supabase. El plan vincula el problema con requisitos verificables, responsables, fechas y evidencias de aceptación.')
p('Esta versión se presenta para revisión del equipo y del docente. El calendario y la distribución de responsabilidades son una propuesta inicial; su aprobación no se presume. El alcance es un prototipo académico, no un sistema clínico autorizado para uso con pacientes reales.')
heading('Organización del documento')
p('1 Project Charter · 2 Trazabilidad · 3 Product Backlog · 4 Responsables · 5 Calendario · 6 Gestión de riesgos · 7 Comunicación · 8 Metodología · 9 Integración · 10 Control de versión · Anexos de evidencia y aceptación.')

page('1 Project Charter')
heading('Nombre y problemática')
p('FarmaCare es un Sistema Distribuido de Trazabilidad y Adherencia Farmacológica. El problema que atiende es la separación entre el registro de recetas y medicamentos de una farmacia o clínica y el seguimiento cotidiano de las dosis por parte del paciente o su cuidador. Sin una relación identificable entre receta, horario y confirmación, resulta difícil consultar qué dosis fueron registradas y detectar pendientes.')
heading('Justificación')
p('Una plataforma compartida permite mantener registros consistentes y consultar el seguimiento desde web y móvil. El proyecto aplica arquitectura orientada a servicios, operaciones CRUD, persistencia y pruebas automatizadas a un caso de uso concreto. Su valor académico se demostrará mediante escenarios reproducibles; no se atribuirá una mejora clínica a los indicadores del prototipo.')
heading('Objetivo general')
p('Desarrollar y validar un prototipo multiplataforma de FarmaCare que relacione pacientes, medicamentos, recetas y dispensaciones con la programación y el registro de dosis, mediante servicios REST independientes, React, Flutter y Supabase, con controles de acceso y evidencias de pruebas.')
heading('Objetivos específicos')
table(['ID', 'Objetivo y evidencia de cumplimiento'], [
('O01', 'Gestionar pacientes, medicamentos, recetas y dispensaciones con validaciones de integridad y pruebas de stock y referencias.'),
('O02', 'Programar dosis por receta, emitir recordatorios y registrar tomadas o ignoradas sin duplicidad, con pruebas de horario y reintento.'),
('O03', 'Permitir que el panel React y la app Flutter consulten información consistente y manejen errores sin confirmar operaciones fallidas.'),
('O04', 'Persistir en Supabase y restringir el acceso por usuario y rol mediante pruebas de aislamiento y protección de credenciales.'),
('O05', 'Verificar la calidad con CI y ensayar despliegues independientes, documentando la continuidad del servicio de adherencia.'),
('O06', 'Mantener trazabilidad, responsables, riesgos y evidencias de aceptación bajo un control de versiones reproducible.')
], [.55, 6.51], (0,))

page('1 Project Charter y alcance')
heading('Alcance del producto')
p('Incluye catálogo de medicamentos; alta y consulta de pacientes; recetas con fechas y frecuencia; registro de dispensación y movimiento de stock; dosis programadas; recordatorios; confirmación tomada o ignorada; historial por paciente; panel React; app Flutter Android; APIs separadas de inventario y adherencia; persistencia Supabase; autenticación, autorización y pruebas de integración.')
p('Quedan fuera la prescripción automática, recomendaciones de dosificación, diagnóstico, integración con expedientes hospitalarios, facturación, publicación en tiendas, operación clínica real e integración con dispositivos. iOS y sincronización sin conexión se consideran ampliaciones posteriores.')
heading('Arquitectura y restricciones')
p('React y Flutter consumirán dos servicios REST: inventario y recetas, y alertas y adherencia. Supabase proveerá la persistencia y se propone Supabase Auth para la identidad. La programación en segundo plano y la entrega push requieren componentes adicionales por seleccionar; Supabase no sustituye por sí solo el alojamiento de las APIs ni la ejecución de recordatorios.')
p('No se utilizará Docker. El docente deberá validar esta adaptación porque la consigna original menciona contenedores. El despliegue sin contenedores deberá conservar pruebas automatizadas, procesos independientes y recuperación de versiones. No se considerará cumplida esa condición académica sin su aceptación.')
p('El equipo está formado por dos integrantes. Disponibilidad semanal, servicios de alojamiento y presupuesto están por confirmar. Se usarán datos ficticios durante el desarrollo. La clave de servicio de Supabase permanecerá exclusivamente en el backend; habilitar RLS no sustituye las comprobaciones de autorización en APIs que usen una clave privilegiada.')
heading('Principales interesados')
table(['Interesado', 'Necesidad y participación'], [
('Paciente y cuidador', 'Consultar tratamientos y confirmar dosis. Validación con escenarios ficticios; participantes reales no confirmados.'),
('Personal de farmacia o clínica', 'Mantener recetas y dispensaciones; revisar consistencia de datos y flujo web.'),
('Equipo de desarrollo', 'Construir, probar y documentar el producto. Integrantes identificados en la portada.'),
('Docente evaluador', 'Revisar el plan y las evidencias; validar alcance y alternativa sin contenedores. Nombre pendiente.')
], [1.9, 5.16])

page('2 Trazabilidad')
p('Cada requisito tiene un identificador estable. Las historias del backlog detallan su aceptación y el calendario sitúa los entregables. Un cambio de requisito obliga a revisar sus pruebas, responsables y fecha.')
table(['Necesidad o problema', 'Obj.', 'Requisito', 'Historia', 'Entregable'], [
('N01 Registros dispersos de medicamentos, pacientes y recetas.', 'O01', 'RF01 Catálogo. RF02 Pacientes. RF03 Recetas válidas.', 'HU02\nHU03\nHU04', 'E03 Gestión clínica básica'),
('N02 Falta de vínculo entre entrega de medicamento y existencias.', 'O01', 'RF04 Dispensación trazable y stock no negativo.', 'HU05', 'E03 Registro de dispensaciones'),
('N03 Dosis pendientes sin seguimiento consistente.', 'O02', 'RF05 Agenda de dosis. RF06 Recordatorios. RF07 Confirmación única.', 'HU06\nHU07\nHU08', 'E04 Seguimiento y recordatorios'),
('N04 Información difícil de consultar desde distintas plataformas.', 'O03', 'RF08 Historial y vistas equivalentes en React y Flutter.', 'HU09', 'E05 Clientes integrados'),
('N05 Riesgo de pérdida de datos y acceso indebido.', 'O04', 'RNF01 Persistencia. RNF02 Identidad, permisos y secretos protegidos.', 'HU01\nHU10', 'E02 Datos y seguridad'),
('N06 Actualizaciones que pueden afectar alertas y falta de evidencia reproducible.', 'O05\nO06', 'RNF03 Pruebas y despliegue independiente. RNF04 Trazabilidad y documentación.', 'HU11\nHU12', 'E01 Plan de gestión\nE06 Validación y entrega')
], [1.8, .58, 2.15, .65, 1.88], (1,3))
heading('Catálogo de entregables')
p('E01: este plan consolidado v1.0, anexos y registro inicial. E02: esquema Supabase, configuración segura y matriz de permisos probada. E03: CRUD y dispensación con contratos REST. E04: agenda, recordatorios y registro de dosis. E05: panel React y app Flutter integrados. E06: resultados de pruebas, procedimiento de despliegue y reversión, manual de ejecución y evidencia final.')
heading('Condiciones de aceptación global')
p('La aceptación exige ejecutar las historias obligatorias con datos ficticios, sin errores críticos abiertos ni exposición de secretos. Una dosis solo se mostrará como confirmada tras una respuesta exitosa de la API. Los entregables pendientes no se marcarán terminados por disponer únicamente de una interfaz o de archivos de configuración.')

page('3 Product Backlog')
p('Priorización MoSCoW: M significa obligatorio para el alcance propuesto; S, deseable si la capacidad lo permite. Puntos de historia relativos: 3, 5 y 8; no representan horas. Las estimaciones son iniciales para completar y verificar el alcance, e incluyen trabajo pendiente sobre el prototipo existente.')
table(['ID y prioridad', 'Historia de usuario', 'Criterios de aceptación', 'Puntos'], [
('HU01\nM', 'Como usuario, quiero iniciar sesión con permisos según mi función para proteger la información.', 'Una petición sin identidad válida recibe 401; un usuario no puede consultar ni modificar datos de otro paciente; el rol autorizado accede al flujo permitido. Se prueban accesos denegados.', 8),
('HU02\nM', 'Como personal de farmacia, quiero gestionar medicamentos y existencias para mantener el catálogo.', 'Se permite alta, consulta y edición; el stock negativo o no entero se rechaza; no se elimina un medicamento con recetas relacionadas. El error es visible en web.', 3),
('HU03\nM', 'Como personal autorizado, quiero registrar pacientes para asociar sus tratamientos.', 'Se validan campos obligatorios; el paciente conserva un identificador estable; no se elimina si tiene recetas relacionadas. Las consultas respetan los permisos.', 3),
('HU04\nM', 'Como personal de clínica, quiero registrar recetas para definir un tratamiento.', 'Se exige paciente y medicamento existentes, fechas válidas e intervalo positivo; una receta inválida no se guarda. Web y móvil consultan el mismo tratamiento.', 5),
('HU05\nM', 'Como personal de farmacia, quiero registrar una dispensación para relacionar entrega y stock.', 'La operación registra receta, cantidad, fecha y responsable; descuenta stock de forma atómica; rechaza insuficiencia. Repetir la misma solicitud no duplica el descuento.', 8),
('HU06\nM', 'Como paciente, quiero una agenda de dosis para identificar cada toma pendiente.', 'Se generan dosis por receta con identificador único y zona horaria definida; se conservan pendientes anteriores y no se generan fuera de vigencia. Se prueba cambio de día y reinicio.', 8)
], [.72, 2.13, 3.61, .60], (0,3))
p('Dependencias: HU01 y HU10 habilitan la integración protegida. HU05 depende de HU02, HU03 y HU04; HU06 depende de HU04. Los flujos existentes se reutilizarán, pero deberán superar estos criterios antes de aceptarse.', False)

page('3 Product Backlog y aceptación')
table(['ID y prioridad', 'Historia de usuario', 'Criterios de aceptación', 'Puntos'], [
('HU07\nM', 'Como paciente, quiero recibir recordatorios para conocer las dosis programadas.', 'Con permiso concedido y red disponible, el dispositivo de prueba recibe un recordatorio con la app en segundo plano. Se registra el intento y su resultado; reintentos no duplican el evento. Se prueba permiso denegado.', 8),
('HU08\nM', 'Como paciente, quiero registrar una dosis tomada o ignorada para conservar su estado.', 'Se rechaza duplicidad y dosis futura o ajena a la receta; un fallo del servidor no produce confirmación visual. Tras éxito, web y móvil recuperan el mismo registro.', 5),
('HU09\nS', 'Como personal autorizado o paciente, quiero consultar mi historial para revisar los registros.', 'El filtro por paciente y fecha devuelve únicamente registros permitidos; se muestra estado vacío o error cuando corresponde. El indicador explica su base de cálculo y no presenta una conclusión clínica.', 3),
('HU10\nM', 'Como responsable técnico, quiero persistencia Supabase para conservar datos entre reinicios.', 'En un entorno de prueba, crear y editar persiste tras reiniciar APIs. Una actualización no borra filas ajenas. Se comprueban políticas y autorización sin exponer claves en los clientes.', 5),
('HU11\nM', 'Como equipo, queremos pruebas y despliegues separados para limitar fallas entre servicios.', 'CI bloquea cambios con pruebas fallidas. En ensayo, actualizar inventario mantiene respuestas del servicio de adherencia. Se registran salud antes, durante y después y un ejercicio de reversión.', 8),
('HU12\nM', 'Como equipo, queremos evidencias vinculadas al plan para demostrar la aceptación.', 'Cada historia tiene caso, resultado, fecha, versión y responsable; otro integrante reproduce el arranque. Plan, backlog, riesgos y cambios quedan consistentes; no hay defectos críticos abiertos.', 5)
], [.72, 2.13, 3.61, .60], (0,3))
p('Total inicial: 69 puntos, de los cuales 66 son obligatorios y 3 deseables. No se ha medido la velocidad del equipo; la selección de cada sprint se ajustará a su disponibilidad. Reducir alcance obligatorio o mover la entrega requiere acuerdo registrado y revisión del impacto académico.')

page('4 Responsables')
p('Distribución propuesta para un equipo de dos integrantes. Ambos revisarán la asignación al aprobar el plan. MSG identifica a Mariano Sanchez Gallegos; DIVM, a Daniel Isaidvelazquez Martinez. Las siglas representan personas, no puestos adicionales.')
table(['Integrante', 'Roles y responsabilidades propuestas'], [
('Mariano Sanchez Gallegos\nMSG', 'Coordinación y requisitos; seguimiento del plan y riesgos; backend de inventario; base de datos y seguridad; revisión de cambios en Flutter y React.'),
('Daniel Isaidvelazquez Martinez\nDIVM', 'Desarrollo React y Flutter; servicio de adherencia y recordatorios; automatización CI y ensayo de despliegue; revisión del backend y actualización de evidencias técnicas.')
], [2.1, 4.96])
heading('Matriz RACI')
p('R: ejecuta. A: responde por la aceptación interna. C: es consultado. I: recibe información. Cada actividad tiene una sola A; R/A indica que la misma persona ejecuta y responde. La calificación corresponde al docente, no a la A interna.')
table(['Actividad o entregable', 'MSG', 'DIVM', 'Docente'], [
('E01 Plan, alcance y cambios', 'R/A', 'C', 'C'),
('E02 Supabase y seguridad', 'R/A', 'C', 'I'),
('E03 Catálogo, recetas y dispensación', 'R/A', 'R', 'I'),
('E04 Agenda, alertas y adherencia', 'C', 'R/A', 'I'),
('E05 Integración React y Flutter', 'C', 'R/A', 'I'),
('Pruebas cruzadas de aceptación', 'A/R', 'R', 'I'),
('E06 CI y ensayo de despliegue', 'C', 'R/A', 'I'),
('Consolidación y presentación final', 'R/A', 'R', 'C')
], [3.76, .85, .85, 1.6], (1,2,3))
heading('Acuerdos de trabajo')
p('Cada historia tendrá un responsable principal y revisión del otro integrante. Las decisiones que cambien alcance, fechas o seguridad se registrarán antes de incorporarse. Si surge un bloqueo que no se resuelve en un día de trabajo, se comunicará al compañero y se revisará el calendario; si afecta la consigna, se consultará al docente.')

page('5 Calendario')
p('Línea base propuesta: 23 de septiembre al 3 de noviembre de 2026, organizada en tres sprints de dos semanas. Estas fechas no sustituyen la fecha oficial de entrega. La disponibilidad semanal de los integrantes está pendiente de confirmación; el calendario se reestimará tras el primer sprint.')
table(['Periodo 2026', 'Actividad e historias', 'Entregable o hito', 'Responsable'], [
('23 sep', 'Consolidar el plan, asignar responsables y abrir el control de cambios.', 'E01 · H0 Plan v1.0 preparado', 'MSG'),
('23 al 25 sep', 'Validar alcance sin Docker, calendario, permisos y condiciones de prueba con el docente.', 'Acuerdos de línea base por registrar', 'MSG'),
('23 sep al 6 oct\nSprint 1', 'Configurar Supabase e identidad; verificar CRUD de medicamentos, pacientes y recetas. HU01, HU02, HU03, HU04 y HU10: 24 puntos.', 'E02 y E03 parcial · H1 Datos y accesos verificados el 6 oct', 'MSG; DIVM apoya clientes'),
('7 al 20 oct\nSprint 2', 'Registrar dispensación; completar agenda de dosis y confirmación en ambos clientes. HU05, HU06 y HU08: 21 puntos.', 'E03 y E04 parcial · H2 Flujo integrado el 20 oct', 'MSG en HU05; DIVM en HU06 y HU08'),
('21 al 29 oct\nSprint 3', 'Integrar recordatorios y validar historial según capacidad. HU07 y HU09: 11 puntos.', 'E04 y E05 · H3 Recordatorios y clientes el 29 oct', 'DIVM'),
('21 oct al 2 nov\nSprint 3', 'Ejecutar CI, ensayo de despliegue independiente y reversión; consolidar pruebas. HU11 y HU12: 13 puntos.', 'E06 · H4 Candidato a entrega el 2 nov', 'DIVM en CI; MSG en aceptación'),
('3 nov', 'Demostrar escenarios, revisar pendientes y registrar aceptación o acciones correctivas.', 'H5 Entrega final propuesta', 'MSG y DIVM')
], [1.15, 2.63, 2.03, 1.25])
heading('Seguimiento de hitos')
p('H0 a H5 son identificadores de calendario; no sustituyen la denominación H3 de la actividad académica. La evidencia de Unidad I es E01 y sus anexos. Cada revisión de sprint comparará historias aceptadas, bloqueos y capacidad restante. La última fecha incluye cierre documental; no se usará para ocultar trabajo de implementación inconcluso.')

page('6 Gestión de riesgos')
p('Escala: probabilidad P e impacto I de 1 a 3, donde 1 es bajo, 2 medio y 3 alto. Prioridad = P × I: 1–2 baja, 3–4 media y 6–9 alta. Las valoraciones son iniciales. MSG mantiene el registro y cada responsable ejecuta la respuesta; se revisa semanalmente y ante incidentes.')
table(['Riesgo y señal', 'P', 'I', 'Nivel', 'Respuesta y responsable'], [
('R01 Acceso indebido o fuga de secretos. Señal: consulta de otro paciente o clave en cliente.', 2, 3, '6 Alta', 'MSG: mitigar con identidad, permisos y pruebas negativas; datos ficticios. Ante exposición, suspender acceso afectado y revocar la clave.'),
('R02 Dosis o recordatorios incorrectos. Señal: duplicado, horario inválido o cambio de día.', 2, 3, '6 Alta', 'DIVM: usar identificadores únicos, zona horaria explícita y pruebas de límites. Detener emisión afectada y corregir antes de continuar.'),
('R03 Fallo de red o Supabase. Señal: error persistente o escritura incompleta.', 2, 3, '6 Alta', 'MSG: validar transacciones y reintentos idempotentes; mostrar fallos. No simular éxito ni usar datos locales como sustituto silencioso en producción.'),
('R04 Actualización interrumpe alertas. Señal: falla de salud durante despliegue.', 2, 3, '6 Alta', 'DIVM: procesos independientes, contratos compatibles y ensayo de reversión. Revertir el servicio actualizado si falla la comprobación.'),
('R05 Capacidad insuficiente. Señal: arrastre de historias o bloqueo superior a un día.', 3, 2, '6 Alta', 'MSG: revisar avance semanal, reducir primero HU09 y renegociar fechas o alcance restante; registrar el acuerdo.'),
('R06 La alternativa sin Docker no cumple la evaluación. Señal: falta de aprobación.', 2, 3, '6 Alta', 'MSG: consultar al docente del 23 al 25 sep y documentar equivalencia o ajuste requerido. No declarar cumplido el criterio sin validación.'),
('R07 Push bloqueado por permisos o sistema móvil. Señal: prueba en segundo plano fallida.', 2, 2, '4 Media', 'DIVM: probar permiso concedido y denegado, dispositivo y app en segundo plano; registrar limitaciones y conservar agenda visible.'),
('R08 Historial de versiones insuficiente. Señal: cambios sin identificación ni evidencia.', 2, 2, '4 Media', 'MSG: identificar archivos y versiones, activar Git y respaldo privado; revisar índice de evidencias antes de cada hito.')
], [2.34, .33, .33, .66, 3.40], (1,2,3))
p('Un riesgo materializado se registra como incidencia con fecha, responsable, acción y criterio de cierre. Los riesgos altos abiertos que comprometan acceso, integridad de dosis o datos impiden aceptar una versión para uso real.')

page('7 Comunicación')
p('Los canales siguientes son propuestos y se confirmarán al inicio. Se utilizarán mensajes breves para coordinación y archivos versionados para decisiones. Las conversaciones no sustituyen el registro de acuerdos ni la evidencia de pruebas.')
table(['Qué se comunica', 'Destinatario', 'Emisor', 'Medio y frecuencia', 'Evidencia'], [
('Avance, siguiente tarea y bloqueo', 'Ambos integrantes', 'Cada responsable', 'Mensajería del equipo; cada día de trabajo', 'Resumen fechado en bitácora'),
('Alcance, prioridades y cambios', 'Equipo; docente si cambia la consigna', 'MSG', 'Reunión breve y registro de cambios; semanal o por solicitud', 'Decisión, impacto y aceptación registrada'),
('Contratos API y cambios de esquema', 'Integrante que consume o revisa el cambio', 'Autor técnico', 'Pull request y nota técnica; antes de integrar', 'Diff, revisión y pruebas vinculadas'),
('Fallos de pruebas o incidente de datos', 'Ambos integrantes', 'Quien lo detecte', 'Issue y aviso directo; al detectar', 'Incidencia con pasos, impacto y cierre'),
('Resultados de sprint y demostración', 'Equipo y docente según disponibilidad', 'MSG con DIVM', 'Demostración y minuta; 6 oct, 20 oct y 3 nov', 'Historias aceptadas, pendientes y acuerdos'),
('Evidencia de Unidad I y entrega final', 'Docente evaluador', 'MSG; revisión DIVM', 'Medio institucional por confirmar; en cada entrega', 'Documento versionado y comprobante de envío')
], [1.38, 1.22, .85, 1.93, 1.68])
heading('Confidencialidad y escalamiento')
p('Los mensajes y capturas no incluirán claves, contraseñas ni información identificable de pacientes. Se usarán ejemplos ficticios y se revisará el contenido antes de compartirlo. Un incidente de seguridad se comunica al compañero al detectarse y se detiene el flujo afectado; no se difunden credenciales para acelerar una corrección.')
p('Cuando no exista acuerdo sobre una decisión que afecte la rúbrica, MSG documentará las alternativas y solicitará orientación al docente. La decisión y su fecha se incorporarán al control de cambios; una ausencia de respuesta no se interpretará como aprobación.')

page('8 Metodología')
heading('Enfoque seleccionado')
p('Se propone un enfoque ágil iterativo inspirado en Scrum, adaptado a dos integrantes y apoyado por un tablero Kanban. Se elige porque los clientes web y móvil, las APIs y las alertas pueden validarse por incrementos, mientras que las decisiones pendientes sobre seguridad y despliegue requieren retroalimentación temprana. No se declara una implementación completa de Scrum con roles exclusivos.')
heading('Ciclo de trabajo')
p('Cada sprint dura dos semanas. En la planificación se seleccionan historias según prioridad, dependencias y capacidad; cada una se divide en tareas pequeñas. Durante el trabajo se actualiza el tablero: Pendiente, En curso, En revisión, En pruebas y Terminado. Como regla inicial, cada integrante tendrá como máximo una historia en curso; los bloqueos se hacen visibles.')
p('Al cierre se demuestra el incremento y se contrastan los criterios de aceptación. Una retrospectiva breve identifica un ajuste concreto para el siguiente sprint. MSG facilita prioridades y acuerdos; DIVM coordina la integración técnica. Ambos estiman, prueban y revisan el trabajo del compañero.')
heading('Condiciones para iniciar una historia')
p('Una historia puede entrar al sprint cuando tiene necesidad y requisito vinculados, criterios comprobables, responsable, estimación y dependencias identificadas. Si requiere una cuenta, credencial, proveedor push o decisión del docente aún no disponible, se registra el bloqueo o una tarea de investigación antes de comprometer su implementación.')
heading('Definición de terminado')
p('El código debe estar revisado por el otro integrante, superar las pruebas relacionadas y cumplir cada criterio de aceptación. Debe manejar errores, proteger secretos y mantener compatibilidad con los clientes. La evidencia incluirá fecha, versión, entorno y resultado; se actualizarán documentación y trazabilidad. Tener la pantalla construida no basta para cerrar una historia.')
heading('Integración y entrega continua')
p('El proyecto contiene un flujo de CI para pruebas del backend, compilación React y análisis y pruebas Flutter. Su existencia no demuestra una ejecución exitosa en GitHub. El despliegue automático aún debe configurarse: cada servicio tendrá su proceso, variables protegidas, comprobación de salud y procedimiento de reversión. Primero se ensayará en un entorno de prueba con datos ficticios.')
p('Los cambios de esquema deberán ser compatibles con la versión de ambos servicios durante una actualización. El despliegue de inventario no deberá reiniciar adherencia. La continuidad se verificará con peticiones registradas durante el ensayo y no solo con la separación de carpetas en el código.')

page('9 Integración')
p('El Project Charter delimita el problema y los objetivos. La trazabilidad los convierte en requisitos y entregables; el backlog transforma esos requisitos en trabajo comprobable. La matriz RACI asigna quién ejecuta y quién responde, mientras que el calendario sitúa el trabajo. Los riesgos condicionan prioridades y aceptación; la comunicación registra decisiones y el control de versiones permite reconstruirlas.')
heading('Ejemplo de una cadena completa')
table(['Componente', 'Vinculación del seguimiento de dosis'], [
('Necesidad y objetivo', 'N03: dosis sin seguimiento consistente. O02: programar, recordar y registrar sin duplicidad.'),
('Requisitos e historias', 'RF05, RF06 y RF07 se implementan con HU06, HU07 y HU08.'),
('Entregable y responsable', 'E04: seguimiento y recordatorios. DIVM ejecuta y responde; MSG revisa los criterios.'),
('Calendario', 'HU06 y HU08 en Sprint 2; HU07 en Sprint 3. H2 y H3 demuestran avances distintos.'),
('Riesgos y controles', 'R02: horarios y duplicados; R07: permisos push. Casos de borde, identidad de dosis y prueba de segundo plano.'),
('Aceptación y evidencia', 'Caso CA03 y CA04 del anexo. Registro de API, captura sin datos reales, versión y revisión del compañero.'),
('Comunicación y versión', 'Resultado en revisión de sprint. Todo cambio de horario o alcance se registra con impacto sobre pruebas y fecha.')
], [1.68, 5.38])
heading('Gestión integrada de cambios')
p('Toda solicitud describe motivo, requisito afectado, beneficio e impacto en esfuerzo, fechas, riesgos y entregables. MSG registra la propuesta y DIVM revisa el impacto técnico. Ambos acuerdan aceptarla, posponerla o rechazarla. Cuando modifica un criterio académico o la fecha oficial, se solicita validación del docente antes de modificar la línea base.')
p('Una solicitud aceptada actualiza, en el mismo ciclo, el backlog, la trazabilidad, la asignación y el calendario. La nueva versión del plan identifica el cambio y conserva la anterior. Una prueba fallida no se resuelve cambiando silenciosamente el criterio de aceptación.')

page('10 Control de versión')
table(['Campo', 'Valor'], [
('Documento', 'Plan de Gestión del Proyecto de FarmaCare'),
('Versión y fecha', '1.0 · 23 de septiembre de 2026'),
('Integrantes', 'Mariano Sanchez Gallegos\nDaniel Isaidvelazquez Martinez'),
('Estado', 'Versión inicial para revisión; aprobación de equipo y docente pendiente'),
('Archivo consolidado', 'FarmaCare_Plan_de_Gestion_v1.0.docx'),
('Custodia propuesta', 'MSG mantiene el plan; DIVM revisa consistencia técnica')
], [1.55, 5.51])
heading('Registro inicial de cambios')
table(['Versión', 'Fecha', 'Cambio registrado', 'Responsables'], [
('1.0', '23 sep 2026', 'Creación del plan consolidado con diez apartados, backlog inicial, calendario propuesto y anexos de evidencia. Revisión pendiente.', 'MSG y DIVM')
], [.65, 1.02, 3.96, 1.43], (0,1))
heading('Procedimiento de versiones')
p('El primer registro es v1.0; no se atribuyen versiones previas ni aprobaciones no documentadas. Las correcciones posteriores de contenido conservarán la versión anterior y se numerarán v1.1, v1.2 y siguientes; una redefinición importante del alcance originará v2.0. Cada cambio incluirá fecha, motivo, autor, revisión e impacto.')
p('La carpeta de Unidad I conservará el documento, anexos y registro de versiones. Se propone iniciar Git en el proyecto y utilizar ramas breves, revisión del compañero y etiquetas para entregas, por ejemplo plan-v1.0. La existencia del flujo de CI no equivale a contar ya con historial de commits o con ejecuciones remotas.')
heading('Revisión antes de la entrega')
p('Confirmar institución, materia, grupo, docente y fecha oficial; validar asignaciones y calendario; resolver la adaptación sin Docker; revisar que las evidencias correspondan a la versión entregada. La aceptación del plan se registrará con fecha y medio de aprobación cuando ocurra, sin firmas ni minutas simuladas.')

page('Anexo A Evidencias y estado inicial')
p('Inventario documental con corte al 23 de septiembre de 2026. Las rutas son relativas a la carpeta FARMACEUTICA. La presencia de código demuestra trabajo realizado, pero no certifica por sí sola una prueba de aceptación, despliegue remoto o uso clínico.')
table(['Evidencia', 'Ubicación y contenido', 'Alcance de la evidencia'], [
('EV01 Arquitectura y arranque', 'README.md; backend/src/inventory-service.js; backend/src/adherence-service.js', 'Dos servicios REST y procedimiento de ejecución. Despliegue independiente en producción pendiente.'),
('EV02 Datos y persistencia', 'backend/supabase/schema.sql; backend/src/storage.js; backend/.env.example', 'Esquema, adaptador y configuración de ejemplo. Conexión real a Supabase por configurar y verificar.'),
('EV03 Cliente web', 'web/src/App.jsx; web/src/components/DashboardOverview.jsx', 'React con módulos CRUD, seguimiento y visualización. No sustituye autorización de usuarios.'),
('EV04 Cliente móvil', 'mobile/lib/main.dart; mobile/lib/api.dart; mobile/lib/config.dart', 'Flutter con selección de paciente, dosis e historial. La selección no es un control de acceso.'),
('EV05 Pruebas automatizadas', 'backend/test/services.test.js; mobile/test/widget_test.dart', 'Casos de prueba existentes; se deben adjuntar salidas fechadas para cada entrega aceptada.'),
('EV06 Integración continua', '.github/workflows/ci.yml', 'Configuración de pruebas y compilación. Despliegue continuo y evidencia de ejecuciones remotas pendientes.'),
('EV07 Compilación Android', 'mobile/build/app/outputs/flutter-apk/app-debug.apk', 'Artefacto de desarrollo; no implica publicación en tienda ni notificaciones push funcionales.')
], [1.34, 2.89, 2.83])
heading('Brechas que orientan el backlog')
p('El prototipo dispone de CRUD y registro de dosis, pero requiere identidad y permisos, conexión Supabase validada, dispensación trazable y notificaciones reales. Las alertas actuales muestran la dosis más reciente pendiente por receta, no todas las vencidas. El porcentaje actual usa dosis tomadas sobre registros realizados; no mide por sí mismo adherencia sobre todas las dosis programadas. Estas limitaciones se atienden o declaran en los criterios del backlog.')

page('Anexo B Plan de pruebas y evidencias')
p('Casos mínimos propuestos para la aceptación. Su estado inicial es pendiente de ejecución bajo este plan. Se utilizarán datos ficticios y un entorno identificado; no se consignarán resultados como aprobados sin ejecutar y revisar el caso.')
table(['Caso', 'Escenario y resultado esperado', 'Historias', 'Responsable'], [
('CA01', 'Crear paciente, medicamento y receta válidos; rechazar referencias o fechas inválidas y eliminación de elementos relacionados.', 'HU02–04', 'MSG'),
('CA02', 'Dispensar existencias suficientes; rechazar insuficiencia; repetir solicitud y verificar un solo movimiento y descuento.', 'HU05', 'MSG'),
('CA03', 'Generar dosis en límites de fecha y zona horaria; conservar pendientes anteriores; registrar una toma una sola vez; simular error de API.', 'HU06\nHU08', 'DIVM'),
('CA04', 'Probar recordatorio con app en segundo plano, permiso denegado y reintento; conservar el resultado del intento sin prometer entrega garantizada.', 'HU07', 'DIVM'),
('CA05', 'Reiniciar APIs y recuperar datos en Supabase; probar token ausente y acceso a otro paciente. No deben exponerse registros ajenos.', 'HU01\nHU10', 'MSG'),
('CA06', 'Consultar registros equivalentes en web y móvil, filtros y estado vacío. Verificar alcance y etiqueta del indicador.', 'HU09', 'DIVM'),
('CA07', 'Ejecutar CI y un despliegue de inventario mientras se consulta adherencia; registrar salud y reversión de versión.', 'HU11', 'DIVM'),
('CA08', 'Reproducir el arranque siguiendo README y auditar correspondencia de historias, evidencias y versión entregada.', 'HU12', 'MSG')
], [.63, 4.55, .83, 1.05], (0,2,3))
heading('Formato para registrar resultados')
p('Cada evidencia incluirá: identificador EV y caso CA; historia y requisito; versión o commit; fecha y entorno; pasos; resultado esperado y obtenido; estado Aprobado, Fallido o Bloqueado; archivo de soporte; ejecutor y revisor. Una minuta incluirá fecha, asistentes reales, acuerdos, responsables y vencimiento. Ambos formatos se completarán cuando ocurra el trabajo.')
p('Criterio de cierre: los casos obligatorios aprobados, incidencias críticas resueltas y evidencias accesibles. El docente determina la aceptación académica; el equipo no reemplaza esa revisión con su propia declaración de cumplimiento.')

ROOT.mkdir(parents=True, exist_ok=True)
doc.save(OUT)
print(OUT)
print(f'Tables: {len(doc.tables)}; paragraphs: {len(doc.paragraphs)}')
