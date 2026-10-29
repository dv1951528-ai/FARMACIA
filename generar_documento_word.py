# -*- coding: utf-8 -*-
"""
Script maestro para generar el documento Word profesional:
"Servicios en la Nube, APIs de Terceros e Integración Segura en el Desarrollo Móvil"
"""

import os
import docx
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml import parse_xml, OxmlElement
from docx.oxml.ns import nsdecls, qn

def create_document():
    doc = docx.Document()

    # Configuración de márgenes estándar (1 pulgada = 2.54 cm)
    for section in doc.sections:
        section.top_margin = Inches(1.0)
        section.bottom_margin = Inches(1.0)
        section.left_margin = Inches(1.0)
        section.right_margin = Inches(1.0)
        section.header_distance = Inches(0.5)
        section.footer_distance = Inches(0.5)

    # Configuración de estilos base
    normal_style = doc.styles['Normal']
    normal_style.font.name = 'Calibri'
    normal_style.font.size = Pt(11)
    normal_style.font.color.rgb = RGBColor(0x33, 0x41, 0x55) # Slate 700
    normal_style.paragraph_format.line_spacing = 1.15
    normal_style.paragraph_format.space_after = Pt(6)

    # Colores corporativos del documento
    COLOR_PRIMARY = RGBColor(0x0F, 0x17, 0x2A)   # Navy 900
    COLOR_SECONDARY = RGBColor(0x02, 0x84, 0xC7) # Sky/Blue 600
    COLOR_ACCENT = RGBColor(0x0D, 0x94, 0x88)    # Teal 600
    COLOR_MUTED = RGBColor(0x64, 0x74, 0x8B)     # Slate 500

    # Funciones auxiliares de estilo
    def set_cell_margins(cell, top=140, bottom=140, left=180, right=180):
        tcPr = cell._tc.get_or_add_tcPr()
        tcMar = parse_xml(f'<w:tcMar {nsdecls("w")}>'
                          f'<w:top w:w="{top}" w:type="dxa"/>'
                          f'<w:bottom w:w="{bottom}" w:type="dxa"/>'
                          f'<w:left w:w="{left}" w:type="dxa"/>'
                          f'<w:right w:w="{right}" w:type="dxa"/>'
                          f'</w:tcMar>')
        tcPr.append(tcMar)

    def set_cell_background(cell, hex_color):
        shading_xml = f'<w:shd {nsdecls("w")} w:fill="{hex_color}"/>'
        cell._tc.get_or_add_tcPr().append(parse_xml(shading_xml))

    def set_cell_border_left_only(cell, hex_color="0284C7", sz="32"):
        borders_xml = f'''<w:tcBorders {nsdecls("w")}>
            <w:top w:val="none"/>
            <w:left w:val="single" w:sz="{sz}" w:space="0" w:color="{hex_color}"/>
            <w:bottom w:val="none"/>
            <w:right w:val="none"/>
        </w:tcBorders>'''
        cell._tc.get_or_add_tcPr().append(parse_xml(borders_xml))

    def set_table_borders(table, hex_color="CBD5E1"):
        tblPr = table._tbl.tblPr
        borders_xml = f'''<w:tblBorders {nsdecls("w")}>
            <w:top w:val="single" w:sz="8" w:space="0" w:color="0F172A"/>
            <w:left w:val="none"/>
            <w:bottom w:val="single" w:sz="12" w:space="0" w:color="0F172A"/>
            <w:right w:val="none"/>
            <w:insideH w:val="single" w:sz="4" w:space="0" w:color="{hex_color}"/>
            <w:insideV w:val="none"/>
        </w:tblBorders>'''
        tblPr.append(parse_xml(borders_xml))

    def add_callout(title, text, bg_color="F8FAFC", border_color="0284C7", title_color="0369A1"):
        tbl = doc.add_table(rows=1, cols=1)
        tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
        cell = tbl.cell(0, 0)
        cell.width = Inches(6.5)
        set_cell_background(cell, bg_color)
        set_cell_border_left_only(cell, border_color, sz="32")
        set_cell_margins(cell, top=140, bottom=140, left=180, right=180)

        p = cell.paragraphs[0]
        p.paragraph_format.space_before = Pt(2)
        p.paragraph_format.space_after = Pt(4)
        run_t = p.add_run(f"📌 {title}\n")
        run_t.font.bold = True
        run_t.font.size = Pt(10.5)
        run_t.font.name = "Calibri"
        run_t.font.color.rgb = RGBColor(int(title_color[:2], 16), int(title_color[2:4], 16), int(title_color[4:], 16))

        run_body = p.add_run(text)
        run_body.font.size = Pt(9.5)
        run_body.font.name = "Calibri"
        run_body.font.color.rgb = RGBColor(0x33, 0x41, 0x55)
        p_space = doc.add_paragraph()
        p_space.paragraph_format.space_after = Pt(4)

    def add_h1(text):
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(18)
        p.paragraph_format.space_after = Pt(6)
        p.paragraph_format.keep_with_next = True
        run = p.add_run(text)
        run.font.name = 'Calibri'
        run.font.size = Pt(18)
        run.font.bold = True
        run.font.color.rgb = COLOR_PRIMARY
        return p

    def add_h2(text):
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(14)
        p.paragraph_format.space_after = Pt(4)
        p.paragraph_format.keep_with_next = True
        run = p.add_run(text)
        run.font.name = 'Calibri'
        run.font.size = Pt(14)
        run.font.bold = True
        run.font.color.rgb = COLOR_SECONDARY
        return p

    def add_h3(text):
        p = doc.add_paragraph()
        p.paragraph_format.space_before = Pt(10)
        p.paragraph_format.space_after = Pt(2)
        p.paragraph_format.keep_with_next = True
        run = p.add_run(text)
        run.font.name = 'Calibri'
        run.font.size = Pt(12)
        run.font.bold = True
        run.font.color.rgb = COLOR_ACCENT
        return p

    def add_bullet(text, bold_prefix="", level=0):
        p = doc.add_paragraph(style='List Bullet')
        p.paragraph_format.space_after = Pt(3)
        p.paragraph_format.left_indent = Inches(0.25 * (level + 1))
        if bold_prefix:
            run_b = p.add_run(bold_prefix)
            run_b.font.bold = True
            run_b.font.color.rgb = COLOR_PRIMARY
        run_t = p.add_run(text)
        return p

    # ==========================================
    # PORTADA DEL DOCUMENTO
    # ==========================================
    p_pre = doc.add_paragraph()
    p_pre.paragraph_format.space_before = Pt(24)
    p_pre.paragraph_format.space_after = Pt(8)
    r_tag = p_pre.add_run("ARQUITECTURA DE SOFTWARE MÓVIL Y CIBERSEGURIDAD CLOUD")
    r_tag.font.size = Pt(10)
    r_tag.font.bold = True
    r_tag.font.color.rgb = COLOR_SECONDARY

    p_title = doc.add_paragraph()
    p_title.paragraph_format.space_after = Pt(12)
    r_title = p_title.add_run("Servicios en la Nube, APIs de Terceros e Integración Segura en Aplicaciones Móviles")
    r_title.font.size = Pt(24)
    r_title.font.bold = True
    r_title.font.color.rgb = COLOR_PRIMARY

    p_sub = doc.add_paragraph()
    p_sub.paragraph_format.space_after = Pt(24)
    r_sub = p_sub.add_run("Desarrollo Técnico Exhaustivo, Mecanismos de Ciberseguridad y Guía Maestra para Presentación de 15 Minutos")
    r_sub.font.size = Pt(13)
    r_sub.font.color.rgb = COLOR_MUTED

    # Caja con metadatos del documento
    tbl_meta = doc.add_table(rows=4, cols=2)
    tbl_meta.alignment = WD_TABLE_ALIGNMENT.CENTER
    meta_data = [
        ("Área / Asignatura:", "Desarrollo Móvil Multiplataforma / Seguridad en Nube"),
        ("Temáticas Principales:", "Cloud BaaS, Ecosistema de APIs REST/GraphQL, Integración Segura (Consumo, Envío y Auth)"),
        ("Estructura del Entregable:", "1. Memoria Técnica | 2. Guion Minuto a Minuto (15 min) | 3. Checklist y Q&A"),
        ("Duración de Exposición:", "15:00 minutos cronometrados (Cumplimiento de rúbrica de evaluación)")
    ]
    for i, (k, v) in enumerate(meta_data):
        row = tbl_meta.rows[i]
        c0, c1 = row.cells[0], row.cells[1]
        c0.width, c1.width = Inches(2.2), Inches(4.3)
        set_cell_background(c0, "F1F5F9")
        set_cell_background(c1, "F8FAFC")
        set_cell_margins(c0, 60, 60, 100, 100)
        set_cell_margins(c1, 60, 60, 100, 100)
        p0 = c0.paragraphs[0]
        p0.paragraph_format.space_after = Pt(0)
        r0 = p0.add_run(k)
        r0.font.bold = True
        r0.font.size = Pt(9.5)
        p1 = c1.paragraphs[0]
        p1.paragraph_format.space_after = Pt(0)
        r1 = p1.add_run(v)
        r1.font.size = Pt(9.5)
    set_table_borders(tbl_meta, "CBD5E1")

    doc.add_page_break()

    # ==========================================
    # ÍNDICE GENERAL Y RESUMEN EJECUTIVO
    # ==========================================
    add_h1("Resumen Ejecutivo y Objetivos de la Exposición")
    doc.add_paragraph(
        "En el desarrollo móvil contemporáneo, los dispositivos no operan como silos aislados de procesamiento. "
        "Las aplicaciones de alta escala dependen fundamentalmente de servicios alojados en la nube y de una intrincada "
        "malla de Interfaces de Programación de Aplicaciones (APIs) de terceros para proveer autenticación federada, pagos, "
        "sincronización en tiempo real, inteligencia artificial y mensajería instantánea. Sin embargo, el entorno móvil "
        "presenta un vector de riesgo crítico: a diferencia de los servidores protegidos en centros de datos, el cliente móvil "
        "se ejecuta en hardware hostil bajo el control total del usuario final, exponiendo binarios a descompilación, "
        "inspección de tráfico y ataques Man-In-The-Middle (MITM)."
    )
    doc.add_paragraph(
        "El presente documento técnico tiene dos propósitos cardinales: en primer lugar, estructurar el marco teórico y "
        "técnico de los tres ejes requeridos (servicios en la nube, APIs de terceros y mecanismos de integración segura para consumo, "
        "envío y autenticación remota); en segundo lugar, proveer un guion cronometrado minuto a minuto diseñado específicamente "
        "para una disertación formal de exactamente quince (15) minutos, garantizando el cumplimiento estricto del estándar de evaluación."
    )

    add_callout(
        "Objetivo de la Exposición (15 Minutos Cronometrados)",
        "Demostrar dominio conceptual y técnico en la integración de servicios cloud y APIs en ecosistemas móviles, "
        "exponiendo con fluidez arquitecturas seguras frente a vectores de ataque contemporáneos mediante un control "
        "estricto del tiempo de ponencia.",
        bg_color="EFF6FF", border_color="1D4ED8", title_color="1E40AF"
    )

    # ==========================================
    # PARTE 1: MEMORIA TÉCNICA Y DESARROLLO DE TEMAS
    # ==========================================
    add_h1("PARTE 1: Desarrollo Técnico y Conceptual")

    # TEMA 1
    add_h2("1. Conceptos de Servicios en la Nube Aplicables al Desarrollo Móvil")
    doc.add_paragraph(
        "La integración de computación en la nube en el ciclo de vida móvil permite resolver las restricciones físicas de "
        "los smartphones y tabletas: memoria RAM limitada, restricciones térmicas de batería y almacenamiento finito. "
        "A través de la nube, las aplicaciones móviles se transforman en terminales inteligentes conectadas a arquitecturas altamente elásticas."
    )

    add_h3("1.1 Modelos de Nube: De IaaS a BaaS y Serverless")
    doc.add_paragraph(
        "Tradicionalmente, los modelos de computación en la nube se han clasificado en IaaS, PaaS y SaaS. No obstante, "
        "en el ecosistema móvil ha surgido un paradigma dominante: BaaS (Backend as a Service) y la computación sin servidor (FaaS/Serverless)."
    )

    # Tabla de modelos cloud para móvil
    tbl_cloud = doc.add_table(rows=5, cols=3)
    tbl_cloud.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_borders(tbl_cloud)
    headers = ["Modelo Cloud", "Definición y Rol en Móvil", "Ejemplos Destacados"]
    for j, h in enumerate(headers):
        cell = tbl_cloud.rows[0].cells[j]
        set_cell_background(cell, "0F172A")
        set_cell_margins(cell, 120, 120, 120, 120)
        p = cell.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = p.add_run(h)
        r.font.bold = True
        r.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)
        r.font.size = Pt(9.5)

    cloud_rows = [
        ("IaaS (Infraestructura)", "Aprovisionamiento de cómputo crudo (VMs, VPC, redes). Rara vez consumido directamente por el móvil por complejidad y seguridad.", "AWS EC2, Google Compute Engine, Azure VMs"),
        ("PaaS (Plataforma)", "Entornos gestionados para desplegar APIs propias (Node, Python, Go, Java) sin administrar SO ni balanceadores.", "AWS Elastic Beanstalk, Heroku, Google App Engine, Railway"),
        ("BaaS (Backend as a Service)", "Servicios listos para móvil: bases de datos en tiempo real, gestión de usuarios, almacenamiento y notificaciones con SDK nativo.", "Google Firebase, Supabase, AWS Amplify, Appwrite"),
        ("Serverless / FaaS", "Ejecución de código impulsado por eventos sin servidores dedicados. Ideal para webhooks y tareas pesadas asíncronas.", "AWS Lambda, Cloud Functions, Cloudflare Workers")
    ]
    col_w = [Inches(1.8), Inches(3.2), Inches(1.5)]
    for i, row in enumerate(cloud_rows):
        tbl_row = tbl_cloud.rows[i+1]
        bg = "F8FAFC" if i % 2 == 0 else "FFFFFF"
        for j, val in enumerate(row):
            cell = tbl_row.cells[j]
            cell.width = col_w[j]
            set_cell_background(cell, bg)
            set_cell_margins(cell, 100, 100, 120, 120)
            p = cell.paragraphs[0]
            if j == 0:
                p.alignment = WD_ALIGN_PARAGRAPH.LEFT
                r = p.add_run(val)
                r.font.bold = True
            else:
                p.alignment = WD_ALIGN_PARAGRAPH.LEFT
                r = p.add_run(val)
            r.font.size = Pt(9)

    doc.add_paragraph().paragraph_format.space_after = Pt(4)

    add_h3("1.2 El Auge del Backend as a Service (BaaS)")
    doc.add_paragraph(
        "BaaS es el estándar de facto para acelerar el 'Time-to-Market' en startups y corporaciones móviles. "
        "Proporciona APIs prefabricadas y SDKs altamente optimizados para iOS, Android y frameworks híbridos como Flutter o React Native. "
        "Sus componentes centrales abarcan:"
    )
    add_bullet("Almacena documentos semiestructurados (JSON) y propaga cambios en submilisegundos mediante conexiones WebSockets o gRPC abiertas.", "Bases de datos NoSQL en tiempo real: ")
    add_bullet("Flujos completos de registro, inicio de sesión, recuperación de credenciales y federación con redes sociales sin escribir un servidor de auth.", "Servicios de Identidad Gestionada: ")
    add_bullet("Almacenamiento masivo para fotos de perfil, comprobantes o videos, con políticas de seguridad granulares vinculadas al ID del usuario.", "Cloud Object Storage: ")
    add_bullet("Canalización de eventos de la app hacia funciones serverless para procesar lógica confidencial de negocio.", "Triggers Cloud y Microfunciones: ")

    add_h3("1.3 Arquitectura Offline-First y Sincronización de Datos")
    doc.add_paragraph(
        "Uno de los mayores retos en aplicaciones móviles es la volatilidad de la conectividad (túneles, ascensores, zonas rurales). "
        "Las arquitecturas modernas en la nube implementan el paradigma 'Offline-First', donde la base de datos local "
        "(SQLite, Room, CoreData o Hive) es la única fuente de verdad directa para la interfaz de usuario, y un motor de "
        "sincronización en segundo plano intercambia deltas con la base de datos cloud."
    )
    add_callout(
        "Resolución de Conflictos en la Nube",
        "Al sincronizar datos offline, dos dispositivos pueden modificar el mismo registro de forma simultánea. "
        "Las estrategias más comunes son: 1) Last-Write-Wins (LWW) basada en marcas de tiempo del servidor; "
        "2) Conflict-free Replicated Data Types (CRDTs) para convergencia determinista automática sin bloqueos; "
        "y 3) Resolución por Reglas de Negocio en el backend.",
        bg_color="F0FDF4", border_color="16A34A", title_color="15803D"
    )

    add_h3("1.4 Notificaciones Push y Mensajería Cloud")
    doc.add_paragraph(
        "Las notificaciones push permiten reactivar a usuarios inactivos o entregar alertas críticas sin mantener conexiones "
        "abiertas permanentes en el dispositivo que drenarían la batería. En los ecosistemas móviles, los proveedores de SO "
        "poseen canales propietarios obligatorios:"
    )
    add_bullet("Canal exclusivo para dispositivos Apple. Requiere certificados APNs o llaves de autenticación (.p8).", "APNs (Apple Push Notification service): ")
    add_bullet("Canal estándar para Android y pasarela unificada para iOS y Web.", "FCM (Firebase Cloud Messaging): ")
    add_bullet("Servicios que abstraen la complejidad de segmentación, plantillas y entrega multicanal sobre FCM y APNs.", "Proveedores de Agregación (OneSignal, AWS SNS): ")

    # TEMA 2
    add_h2("2. Identificación de APIs de Terceros Aplicables al Desarrollo Móvil")
    doc.add_paragraph(
        "Una Application Programming Interface (API) de terceros es un conjunto de subrutinas, protocolos y herramientas expuestas "
        "por una plataforma externa para permitir que desarrolladores externos consuman sus funcionalidades especializadas. "
        "En lugar de reinventar infraestructuras hipercomplejas como cartografía satelital o cumplimiento bancario PCI-DSS, "
        "las aplicaciones móviles delegan estas responsabilidades en proveedores especializados."
    )

    add_h3("2.1 Protocolos de Interconexión en Móvil")
    add_bullet("Protocolo sin estado sobre HTTP/1.1 o HTTP/2, con respuestas en formato JSON. Es el estándar ubicuo por su compatibilidad y sencillez.", "REST (Representational State Transfer): ")
    add_bullet("Lenguaje de consulta desarrollado por Meta. Permite al cliente móvil solicitar exactamente los campos necesarios, erradicando los problemas de Over-fetching y Under-fetching, vital para ahorrar consumo de datos móviles.", "GraphQL: ")
    add_bullet("Framework de Google basado en HTTP/2 y Protocol Buffers binarios. Ofrece latencias ultrabajas y serialización eficiente, ideal para microservicios y telecomunicaciones móviles de alto desempeño.", "gRPC: ")
    add_bullet("Conexión persistente full-duplex bidireccional sobre TCP. Imprescindible para chats móviles, subastas en vivo y trading financiero.", "WebSockets: ")

    add_h3("2.2 Catálogo de APIs de Terceros por Dominio Funcional")
    doc.add_paragraph("A continuación se identifican las principales familias de APIs que componen el ecosistema móvil contemporáneo:")

    # Tabla de APIs de terceros
    tbl_api = doc.add_table(rows=7, cols=3)
    tbl_api.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_borders(tbl_api)
    api_headers = ["Categoría de API", "Proveedores Principales", "Casos de Uso en Aplicaciones Móviles"]
    for j, h in enumerate(api_headers):
        cell = tbl_api.rows[0].cells[j]
        set_cell_background(cell, "0F172A")
        set_cell_margins(cell, 120, 120, 120, 120)
        p = cell.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = p.add_run(h)
        r.font.bold = True
        r.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)
        r.font.size = Pt(9.5)

    api_rows = [
        ("Geolocalización y Mapas", "Google Maps Platform, Mapbox SDK, Radar, OpenStreetMap", "Geocodificación inversa, trazado de rutas de entrega en vivo, geovallas (geofencing) para promociones y cálculo de distancias."),
        ("Pasarelas de Pago y FinTech", "Stripe Mobile SDK, Mercado Pago, PayPal, Apple/Google Pay", "Cobro seguro con tarjetas de crédito/débito tokenizadas cumpliendo PCI-DSS Nivel 1, suscripciones recurrentes y transferencias instantáneas."),
        ("Autenticación e Identidad", "Google Identity, Sign in with Apple, Auth0, Firebase Auth", "Inicio de sesión en un clic (Social Login), verificación de números celulares mediante OTP y delegación de gestión de contraseñas."),
        ("Comunicaciones y Mensajería", "Twilio, SendGrid, Agora.io, WhatsApp Business API", "Envío de SMS con códigos 2FA, llamadas de voz sobre IP (VoIP), videollamadas peer-to-peer y correos transaccionales."),
        ("Inteligencia Artificial y ML", "OpenAI API, Google Gemini, AWS Rekognition, Google ML Kit", "Reconocimiento de texto en imágenes (OCR), moderación de contenido fotográfico, asistentes virtuales contextuales y traducción en tiempo real."),
        ("Analítica y Atribución", "Mixpanel, Amplitude, AppsFlyer, Google Analytics for Firebase", "Seguimiento del embudo de conversión de usuarios, análisis de retención, atribución de campañas publicitarias pagadas.")
    ]
    col_w_api = [Inches(1.8), Inches(2.2), Inches(2.5)]
    for i, row in enumerate(api_rows):
        tbl_row = tbl_api.rows[i+1]
        bg = "F8FAFC" if i % 2 == 0 else "FFFFFF"
        for j, val in enumerate(row):
            cell = tbl_row.cells[j]
            cell.width = col_w_api[j]
            set_cell_background(cell, bg)
            set_cell_margins(cell, 100, 100, 120, 120)
            p = cell.paragraphs[0]
            if j == 0:
                p.alignment = WD_ALIGN_PARAGRAPH.LEFT
                r = p.add_run(val)
                r.font.bold = True
            else:
                p.alignment = WD_ALIGN_PARAGRAPH.LEFT
                r = p.add_run(val)
            r.font.size = Pt(9)

    doc.add_paragraph().paragraph_format.space_after = Pt(4)

    add_h3("2.3 Buenas Prácticas y Riesgos de Integración")
    add_bullet("Una caída en un proveedor de mapas o pagos no debe congelar la aplicación. Se deben implementar timeouts agresivos, políticas de reintentos exponenciales con jitter y fallbacks visuales amigables.", "Resiliencia y Circuit Breakers: ")
    add_bullet("Las APIs de terceros imponen cuotas por minuto o por mes. Es mandatorio cachear respuestas estáticas en el cliente para reducir costos operativos.", "Gestión de Rate Limits y Costos: ")
    add_bullet("Nunca comunicar la app móvil directamente con endpoints que requieran claves privadas maestras. Se debe utilizar un servidor proxy propio (Backend-for-Frontend o BFF) que almacene los secretos y distribuya tokens de acceso temporales y de alcance restringido.", "Arquitectura BFF (Backend-for-Frontend): ")

    # TEMA 3
    add_h2("3. Mecanismos de Integración Segura con Servicios en la Nube")
    doc.add_paragraph(
        "A diferencia de las arquitecturas web tradicionales donde el código de backend permanece confinado en un datacenter, "
        "las aplicaciones móviles se distribuyen como ejecutables binarios (APK, AAB, IPA) en dispositivos no confiables. "
        "Cualquier atacante con acceso físico puede aplicar ingeniería inversa, decompilar el código con herramientas como JADX o Ghidra, "
        "y capturar el tráfico de red mediante proxies como Burp Suite o mitmproxy. Por ende, la integración segura exige "
        "asumir una postura estricta de 'Zero Trust' (Cero Confianza)."
    )

    add_h3("3.1 Consumo Seguro de Datos (Descarga e Integridad)")
    doc.add_paragraph(
        "El consumo de datos comprende toda interacción donde la aplicación móvil solicita y procesa información proveniente de la nube. "
        "Los mecanismos indispensables para blindar esta vía son:"
    )
    add_bullet("Toda comunicación debe forzarse sobre HTTPS utilizando TLS 1.3. Esto garantiza confidencialidad e integridad criptográfica en el canal, neutralizando ataques pasivos de escucha en redes públicas.", "Cifrado en Tránsito con TLS 1.3: ")
    add_bullet("Mecanismo de seguridad crítico donde la aplicación móvil lleva incrustada la huella digital criptográfica (hash SHA-256 de la Public Key del certificado del servidor). Incluso si un atacante instala una Autoridad Certificadora (CA) maliciosa en el almacén de certificados del teléfono o utiliza un proxy de intercepción, la app detectará la discrepancia de llaves y abortará la conexión inmediatamente.", "SSL / Certificate Pinning (Public Key Pinning): ")
    add_bullet("Para prevenir 'app bricking' (inoperatividad total si el certificado expira o es revocado de emergencia), la app debe incluir al menos un 'Backup Pin' (pin de respaldo) de una clave intermedia o raíz de contingencia.", "Estrategia de Backup Pins: ")
    add_bullet("Los datos descargados jamás deben guardarse en texto claro en SharedPreferences o archivos planos. Se debe emplear bases de datos cifradas con AES-256 (como SQLCipher) cuyas llaves maestras residan en hardware seguro.", "Caché Cifrada en Reposo: ")
    add_bullet("En Android, usar FLAG_SECURE en las actividades; en iOS, ocultar la vista al entrar a multitarea para evitar que capturas automáticas del sistema operativo expongan datos bancarios o médicos.", "Prevención de Fugas de Pantalla (Screen Masking): ")

    add_h3("3.2 Envío Seguro de Datos (Carga, Idempotencia y Transacciones)")
    doc.add_paragraph(
        "Al enviar datos hacia la nube, el riesgo reside en la alteración maliciosa de parámetros, la inyección de cargas útiles hostiles, "
        "los ataques de repetición (Replay Attacks) y la duplicidad transaccional por fallas de cobertura móvil."
    )
    add_bullet("El cliente móvil puede validar formularios para optimizar UX, pero el servidor NUNCA debe confiar en el cliente. Todo dato de entrada debe ser validado con esquemas estrictos (DTOs) y sanitizado contra inyecciones SQL, NoSQL y XSS.", "Validación Estricta en Servidor (Zero Trust Input): ")
    add_bullet("Toda solicitud transaccional (ej. creación de un pago) debe incluir una cabecera 'Idempotency-Key' con un UUIDv4 generado en el móvil. Si la red móvil se corta antes de recibir la confirmación y la app reintenta el envío, el servidor reconoce la clave y devuelve la respuesta cacheada sin duplicar el cobro ni la orden.", "Idempotencia mediante 'Idempotency-Key': ")
    add_bullet("Para evitar que un atacante capture una petición legítima y la retransmita repetidamente, las llamadas críticas deben incluir cabeceras de Timestamp y Nonce (número criptográfico de un solo uso) firmadas con HMAC-SHA256.", "Mitigación de Replay Attacks con Nonce y Timestamp: ")
    add_bullet("Cuando la app necesita subir archivos pesados (fotos, PDFs médicos), jamás debe enviar el archivo a través del servidor de API principal ni portar llaves con permisos de escritura directa en buckets S3. La app solicita al servidor una 'Pre-Signed URL' (URL prefirmada temporal con expiración de 5 a 15 minutos), subiendo el binario directamente al almacenamiento cloud de forma segura y descargando de carga al backend.", "Carga de Archivos mediante URLs Prefirmadas (Pre-Signed URLs): ")

    add_h3("3.3 Autenticación Remota y Gestión Segura de Credenciales")
    doc.add_paragraph(
        "La autenticación remota valida la identidad del usuario y autoriza sus operaciones en el backend. "
        "Constituye la piedra angular de toda la seguridad de la solución."
    )
    add_bullet("Las aplicaciones móviles son clientes públicos: cualquier clave de API de backend privada o secreto de cliente (Client Secret) compilado dentro del código binario puede ser extraído en minutos desensamblando el archivo APK/IPA. Por tanto, está terminantemente prohibido almacenar credenciales maestras en el cliente.", "La Regla de Oro: Prohibición de Secretos en Clientes Públicos: ")
    add_bullet("Es el estándar de la industria (RFC 7636). Elimina el riesgo de interceptación del código de autorización en el dispositivo móvil. La app genera un 'code_verifier' criptográficamente aleatorio y deriva un 'code_challenge' (mediante hash SHA-256). El servidor valida que solo quien posee el verificador original puede canjear el código por los tokens, neutralizando el secuestro de Deep Links.", "OAuth 2.0 con PKCE (Proof Key for Code Exchange): ")
    add_bullet("Arquitectura de tokens dual: 1) Access Token (JWT) de corta vigencia (15 minutos), almacenado exclusivamente en la memoria RAM volátil de la app; 2) Refresh Token de larga duración (días o semanas) resguardado en el almacenamiento seguro de hardware. Al renovar el Access Token, se emite un nuevo Refresh Token y se invalida el anterior (Refresh Token Rotation). Si un Refresh Token viejo intenta ser reutilizado, el backend detecta el robo de credenciales y revoca toda la sesión del usuario.", "Ciclo de Vida de Tokens JWT y Refresh Token Rotation (RTR): ")
    add_bullet("Los secretos, llaves criptográficas y refresh tokens deben guardarse exclusivamente en los módulos de hardware criptográfico dedicados: Android Keystore (respaldado por TEE / StrongBox) en Android, y Keychain Services (respaldado por Secure Enclave) en iOS. En frameworks multiplataforma se utiliza 'flutter_secure_storage' o librerías análogas.", "Almacenamiento en Hardware Seguro (Keystore / Keychain): ")
    add_bullet("Permite desbloquear llaves del Keystore/Keychain mediante la biometría del sistema operativo (FaceID, TouchID, BiometricPrompt). Los datos biométricos jamás salen del sensor ni se transmiten por la red; la biometría actúa únicamente como llave de acceso para liberar el token criptográfico firmado.", "Autenticación Biométrica y Passkeys (FIDO2): ")
    add_bullet("Servicios como Google Play Integrity API y Apple DeviceCheck / App Attest generan atestaciones criptográficas firmadas por el fabricante para garantizar al backend que la petición proviene de un binario legítimo, descargado de la tienda oficial, ejecutándose en un dispositivo genuino no rooteado ni alterado.", "Atestación de Integridad de la App (Device Integrity & Attestation): ")

    doc.add_page_break()

    # ==========================================
    # PARTE 2: PLAN MAESTRO DE PRESENTACIÓN (15 MIN)
    # ==========================================
    add_h1("PARTE 2: Plan Maestro de Presentación de 15 Minutos")
    doc.add_paragraph(
        "A continuación se detalla la estructura formal de la presentación de 15 minutos, desglosada diapositiva por diapositiva. "
        "Para garantizar que la exposición sea válida y cubra con precisión milimétrica los quince minutos estipulados por la rúbrica, "
        "cada sección incluye el cronometraje exacto, los elementos visuales recomendados y el GUIÓN TEXTUAL COMPLETO DEL EXPOSITOR, "
        "calibrado a una velocidad de habla profesional (130-140 palabras por minuto con pausas de énfasis y respiración)."
    )

    # Tabla resumen de tiempos
    tbl_time = doc.add_table(rows=13, cols=4)
    tbl_time.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_borders(tbl_time)
    time_headers = ["Diapositiva", "Tema / Bloque", "Tiempo Asignado", "Cronómetro Acumulado"]
    for j, h in enumerate(time_headers):
        cell = tbl_time.rows[0].cells[j]
        set_cell_background(cell, "0F172A")
        set_cell_margins(cell, 120, 120, 120, 120)
        p = cell.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = p.add_run(h)
        r.font.bold = True
        r.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)
        r.font.size = Pt(9.5)

    timeline_data = [
        ("Slide 1", "Portada y Gancho: El Reto de la App Moderna", "01:10 min (70 s)", "00:00 - 01:10"),
        ("Slide 2", "Hoja de Ruta y Objetivos de la Sesión", "00:50 min (50 s)", "01:10 - 02:00"),
        ("Slide 3", "Servicios Cloud Móviles: Del IaaS al BaaS Moderno", "01:30 min (90 s)", "02:00 - 03:30"),
        ("Slide 4", "Bases de Datos Real-Time, Sincronización y Push", "01:30 min (90 s)", "03:30 - 05:00"),
        ("Slide 5", "APIs de Terceros: El Catálogo Funcional Crítico", "01:30 min (90 s)", "05:00 - 06:30"),
        ("Slide 6", "Criterios de Selección, Costos y Patrón BFF", "01:30 min (90 s)", "06:30 - 08:00"),
        ("Slide 7", "Seguridad I: Consumo de Datos, TLS 1.3 y SSL Pinning", "01:40 min (100 s)", "08:00 - 09:40"),
        ("Slide 8", "Seguridad II: Envío de Datos, Idempotencia y URLs Prefirmadas", "01:40 min (100 s)", "09:40 - 11:20"),
        ("Slide 9", "Seguridad III: Autenticación, OAuth 2.0 con PKCE y Tokens JWT", "01:40 min (100 s)", "11:20 - 13:00"),
        ("Slide 10", "Hardware Keystore/Keychain, Biometría y App Attest", "01:00 min (60 s)", "13:00 - 14:00"),
        ("Slide 11", "Arquitectura de Referencia End-to-End Integrada", "00:40 min (40 s)", "14:00 - 14:40"),
        ("Slide 12", "Conclusiones Clave y Apertura de Preguntas", "00:20 min (20 s)", "14:40 - 15:00")
    ]
    col_w_t = [Inches(1.0), Inches(2.8), Inches(1.4), Inches(1.3)]
    for i, row in enumerate(timeline_data):
        tbl_row = tbl_time.rows[i+1]
        bg = "F8FAFC" if i % 2 == 0 else "FFFFFF"
        for j, val in enumerate(row):
            cell = tbl_row.cells[j]
            cell.width = col_w_t[j]
            set_cell_background(cell, bg)
            set_cell_margins(cell, 100, 100, 120, 120)
            p = cell.paragraphs[0]
            if j in (0, 3):
                p.alignment = WD_ALIGN_PARAGRAPH.CENTER
                r = p.add_run(val)
                if j == 0:
                    r.font.bold = True
            else:
                p.alignment = WD_ALIGN_PARAGRAPH.LEFT
                r = p.add_run(val)
            r.font.size = Pt(9)

    doc.add_paragraph().paragraph_format.space_after = Pt(8)

    # DESGLOSE DIAPOSITIVA POR DIAPOSITIVA CON GUIÓN LITERAL
    slides_info = [
        {
            "num": "Diapositiva 1",
            "time": "00:00 a 01:10 (Duración: 1 minuto 10 segundos)",
            "title": "Portada y Gancho: El Reto de la Aplicación Móvil Moderna",
            "visuals": "Título de la presentación en tipografía robusta, ilustración minimalista de un smartphone conectado a nodos de nube y candados criptográficos. Nombre del expositor y fecha.",
            "script": (
                "Buenos días a todos los presentes y miembros del comité evaluador. Cuando un usuario abre una aplicación bancaria, "
                "de transporte o de comercio electrónico en su smartphone, rara vez reflexiona sobre el milagro de ingeniería distribuida "
                "que ocurre frente a sus ojos en fracciones de segundo. La interfaz gráfica no es más que la punta de un iceberg colosal: "
                "por debajo, la aplicación se comunica simultáneamente con microservicios en la nube, procesa pagos cifrados, "
                "solicita mapas satelitales a proveedores externos y verifica que la identidad del usuario sea legítima. "
                "\n\nSin embargo, este ecosistema hiperconectado enfrenta una paradoja existencial: mientras que el servidor web tradicional "
                "opera resguardado en la fortaleza de un datacenter, el software móvil vive en territorio hostil, en el bolsillo del usuario, "
                "donde cualquier atacante puede interceptar el tráfico, clonar peticiones o descompilar el código binario. "
                "Hoy analizaremos a profundidad los conceptos clave de servicios en la nube, el ecosistema de APIs de terceros y, "
                "fundamentalmente, los mecanismos criptográficos indispensables para blindar el consumo, envío y autenticación de datos móviles."
            ),
            "tips": "Proyectar voz firme y segura. Hacer una pausa dramática de 2 segundos tras mencionar 'territorio hostil'. Mirar al tribunal a los ojos."
        },
        {
            "num": "Diapositiva 2",
            "time": "01:10 a 02:00 (Duración: 50 segundos)",
            "title": "Hoja de Ruta y Objetivos de la Sesión",
            "visuals": "Diagrama de flujo horizontal dividido en tres grandes bloques cromáticos: 1. Nube Móvil (BaaS/Serverless), 2. Malla de APIs Externas, 3. Seguridad Zero Trust (Consumo, Envío y Auth). Marcador de tiempo de 15 minutos en la esquina.",
            "script": (
                "Para abordar este desafío con rigor técnico, dividiremos nuestra presentación en tres actos estratégicos: "
                "\n\nEn el primer bloque, reconoceremos los fundamentos de la nube adaptados al móvil, entendiendo por qué los modelos clásicos "
                "han cedido paso a plataformas BaaS y paradigmas Offline-First. "
                "\n\nEn el segundo bloque, identificaremos las APIs de terceros esenciales que potencian el software moderno, evaluando cómo "
                "gestionar cuotas, costos y desacoplamiento de arquitectura. "
                "\n\nFinalmente, en el tercer bloque —el núcleo más crítico de nuestra exposición—, desglosaremos los mecanismos de integración segura: "
                "cómo consumir datos sin sufrir ataques de intercepción mediante SSL Pinning, cómo enviar información garantizando la idempotencia "
                "y previniendo ataques de repetición, y cómo autenticar identidades mediante el estándar de oro: OAuth 2.0 con PKCE respaldado en hardware seguro."
            ),
            "tips": "Gesticular con las manos al enumerar los tres bloques para dar ritmo visual a la audiencia."
        },
        {
            "num": "Diapositiva 3",
            "time": "02:00 a 03:30 (Duración: 1 minuto 30 segundos)",
            "title": "Servicios Cloud Móviles: Del IaaS al Backend as a Service (BaaS)",
            "visuals": "Tabla comparativa y diagrama evolutivo mostrando la transición de IaaS (máquinas virtuales) -> PaaS -> BaaS (Firebase, Supabase, Amplify). Iconos de base de datos en tiempo real, autenticación lista para usar y microfunciones serverless.",
            "script": (
                "Iniciemos con el primer tema: los servicios en la nube en el desarrollo móvil. Durante años, construir una aplicación móvil "
                "implicaba que los ingenieros debían montar servidores dedicados en IaaS, configurar sistemas operativos, balanceadores de carga "
                "y escribir manualmente servicios de autenticación y bases de datos. Esto provocaba un 'Time-to-Market' excesivamente lento "
                "y arquitecturas difíciles de escalar. "
                "\n\nHoy en día, el desarrollo móvil de alto rendimiento está dominado por el modelo BaaS (Backend as a Service), "
                "encabezado por plataformas como Firebase de Google, Supabase y AWS Amplify. ¿Por qué es tan revolucionario para el desarrollo móvil? "
                "Porque un BaaS empaqueta y abstrae toda la fontanería de infraestructura que una app necesita: entrega SDKs nativos optimizados "
                "para iOS, Android o Flutter, proveyendo bases de datos NoSQL que propagan datos en tiempo real mediante WebSockets, "
                "almacenamiento de archivos con escalabilidad elástica y funciones Serverless desencadenadas por eventos. "
                "\n\nDe esta manera, el equipo de desarrollo móvil puede concentrarse plenamente en la experiencia de usuario y en la lógica de negocio, "
                "apoyándose en una infraestructura cloud que escala automáticamente de diez usuarios a millones de peticiones concurrentes."
            ),
            "tips": "Mencionar explícitamente ejemplos conocidos como Firebase y Supabase para anclar los conceptos en tecnologías reales del mercado."
        },
        {
            "num": "Diapositiva 4",
            "time": "03:30 a 05:00 (Duración: 1 minuto 30 segundos)",
            "title": "Bases de Datos Real-Time, Sincronización y Notificaciones Push",
            "visuals": "Diagrama de sincronización 'Offline-First' mostrando la app leyendo de la base de datos local (SQLite/Room) y un motor sincronizando deltas con la nube. Diagrama del flujo de APNs y FCM despertando una app dormida mediante Push Notifications.",
            "script": (
                "Al trabajar con la nube desde dispositivos móviles, nos enfrentamos a una realidad inevitable: la conexión móvil es inestable, "
                "intermitente y propensa a desconexiones abruptas cuando el usuario entra a un elevador o a un sótano. "
                "Por este motivo, las aplicaciones profesionales han adoptado la arquitectura 'Offline-First'. "
                "\n\nBajo este paradigma, la interfaz de la aplicación nunca se conecta de forma sincrónica y bloqueante a la base de datos en la nube. "
                "En su lugar, la app siempre lee y escribe directamente sobre una base de datos local en el dispositivo —como SQLite, Room o Hive—. "
                "Un motor en segundo plano se encarga de sincronizar los deltas cuando la conectividad se restablece. Esto plantea un reto clásico: "
                "¿qué sucede si dos dispositivos modifican el mismo registro sin conexión? Se emplean algoritmos de convergencia determinista "
                "como los CRDTs (Conflict-free Replicated Data Types) o políticas estandarizadas de Last-Write-Wins basadas en marcas de tiempo del servidor. "
                "\n\nComplementariamente, los servicios cloud para móvil incorporan la infraestructura de Notificaciones Push. "
                "Mantener una app despierta en segundo plano escuchando peticiones de red destruiría la batería del teléfono. "
                "Mediante pasarelas cloud como FCM para Android y APNs para iOS, los servidores de la nube envían cargas útiles ligeras "
                "que despiertan a la app solo cuando hay eventos críticos que reportar."
            ),
            "tips": "Enfatizar el valor de la batería y la experiencia de usuario como factores decisivos en la arquitectura cloud móvil."
        },
        {
            "num": "Diapositiva 5",
            "time": "05:00 a 06:30 (Duración: 1 minuto 30 segundos)",
            "title": "APIs de Terceros: El Catálogo Funcional Crítico",
            "visuals": "Matriz visual dividida en 4 cuadrantes ilustrados con logos y descripciones: 1. Geolocalización (Google Maps/Mapbox), 2. FinTech y Pagos (Stripe/Mercado Pago), 3. Comunicación (Twilio/Agora), 4. Inteligencia Artificial (OpenAI/Gemini/ML Kit).",
            "script": (
                "Pasemos a nuestro segundo eje temático: las APIs de terceros aplicables al desarrollo móvil. "
                "En la actualidad, ninguna empresa exitosa construye su propio sistema de procesamiento con tarjetas de crédito, "
                "ni lanza sus propios satélites para trazar mapas callejeros. Las APIs de terceros permiten ensamblar capacidades "
                "empresariales hiperespecializadas en cuestión de días. "
                "\n\nPodemos clasificar las APIs móviles más críticas en cuatro grandes dominios funcionales: "
                "\n\nPrimero, Geolocalización y Mapas, liderado por Google Maps Platform y Mapbox. No solo permiten pintar un mapa interactivo, "
                "sino calcular matrices de distancia, geocodificación inversa y activar geovallas publicitarias cuando el usuario entra a un perímetro. "
                "\n\nSegundo, Pasarelas de Pago y FinTech, como Stripe y Mercado Pago. Estas APIs son vitales porque aíslan a la aplicación móvil "
                "del alcance de la estricta normativa PCI-DSS: los datos de la tarjeta bancaria se tokenizan directamente en los servidores de la pasarela, "
                "garantizando que el desarrollador nunca toque el número de tarjeta en texto claro. "
                "\n\nTercero, Comunicaciones y Mensajería, con gigantes como Twilio y Agora.io, permitiendo validar teléfonos con códigos OTP por WhatsApp o SMS, "
                "y habilitar videollamadas peer-to-peer en tiempo real mediante WebRTC. "
                "\n\nY cuarto, la frontera de la Inteligencia Artificial: integrando modelos de visión y lenguaje como Google Gemini u OpenAI "
                "para reconocimiento óptico de caracteres o traducción automática en el bolsillo del usuario."
            ),
            "tips": "Citar el cumplimiento PCI-DSS como ejemplo de por qué usar APIs de terceros no es solo rapidez, sino una necesidad legal y de seguridad."
        },
        {
            "num": "Diapositiva 6",
            "time": "06:30 a 08:00 (Duración: 1 minuto 30 segundos)",
            "title": "Criterios Técnicos para la Selección e Integración de APIs",
            "visuals": "Esquema del patrón BFF (Backend-for-Frontend) actuando como escudo entre la app móvil y las APIs de terceros. Gráficos de Rate Limits y el mecanismo Circuit Breaker ante caídas del proveedor.",
            "script": (
                "Sin embargo, integrar APIs de terceros de manera irresponsable puede llevar al fracaso absoluto de una aplicación móvil. "
                "¿Bajo qué criterios técnicos debemos evaluar y seleccionar una API externa? "
                "\n\nEl primer criterio es la Resiliencia y los Acuerdos de Nivel de Servicio (SLAs). Si la API externa se cae, ¿nuestra app se congela "
                "y colapsa? La respuesta debe ser no. Debemos implementar el patrón Circuit Breaker y mecanismos de reintento con retroceso exponencial y jitter, "
                "acompañados de degradación elegante en la interfaz gráfica. "
                "\n\nEl segundo criterio son los Límites de Tasa (Rate Limits) y la estructura de costos. Muchas APIs comerciales cobran por petición: "
                "si no implementamos una capa de caché local en el dispositivo móvil para almacenar respuestas estáticas —como catálogos o coordenadas—, "
                "la factura de la nube se disparará astronómicamente. "
                "\n\nY el tercer criterio —y el más importante a nivel de arquitectura— es el principio de desacoplamiento mediante el patrón "
                "BFF o Backend-for-Frontend. Jamás debemos permitir que el código de la app móvil hable directamente con APIs de terceros "
                "que requieran llaves maestras o secretos. Si incrustamos un 'API Secret' en el código de Flutter, Swift o Kotlin, cualquier atacante "
                "lo extraerá en dos minutos. El móvil debe hablar únicamente con nuestro propio backend intermedio, y este backend gestiona las APIs de terceros de forma segura."
            ),
            "tips": "Subrayar con tono enérgico la prohibición de poner claves maestras en el cliente móvil. Esto prepara el terreno para el bloque de seguridad."
        },
        {
            "num": "Diapositiva 7",
            "time": "08:00 a 09:40 (Duración: 1 minuto 40 segundos)",
            "title": "Integración Segura I: Consumo de Datos, TLS 1.3 y SSL Pinning",
            "visuals": "Diagrama de un ataque Man-In-The-Middle (MITM) interceptando una red Wi-Fi pública vs la solución con Certificate Pinning (verificación de hash SHA-256 de la Public Key en la app). Ilustración de SQLite cifrado con SQLCipher.",
            "script": (
                "Entramos ahora al tercer tema, el núcleo técnico más exigente: los mecanismos de integración segura con servicios en la nube. "
                "Comenzaremos analizando el Consumo de Datos, es decir, el flujo de descarga de información hacia el dispositivo móvil. "
                "\n\nMuchos desarrolladores asumen ingenuamente que por el simple hecho de utilizar URLs 'https' su aplicación está 100% blindada. "
                "Esto es un grave error conceptual. En una red Wi-Fi pública, o en un dispositivo donde un atacante ha instalado un certificado de usuario "
                "malicioso, herramientas como Burp Suite o Charles Proxy pueden realizar un ataque Man-In-The-Middle (hombre en el medio), "
                "descifrando, leyendo y alterando todo el tráfico confidencial que consume la aplicación. "
                "\n\n¿Cómo neutralizamos este vector de ataque? Implementando SSL Pinning, específicamente 'Public Key Pinning'. "
                "En lugar de confiar ciegamente en cualquier Autoridad Certificadora que el sistema operativo tenga en su almacén de confianza, "
                "la aplicación móvil lleva 'cableado' en su código el hash criptográfico SHA-256 de la clave pública del servidor legítimo. "
                "Durante el protocolo de enlace TLS, la app extrae la clave pública del certificado recibido: si los hashes no coinciden exactamente, "
                "la app destruye la conexión de inmediato. "
                "\n\nEso sí, como buena práctica de arquitectura, siempre debemos implementar 'Backup Pins' o pines de contingencia: "
                "si el certificado principal de nuestro servidor expira o debe ser revocado de emergencia, un pin de respaldo preinstalado evitará "
                "que la aplicación quede permanentemente inutilizada ('brickeada') para millones de usuarios. "
                "\n\nFinalmente, los datos consumidos deben protegerse en reposo: nunca guardarlos en texto claro, sino en bases de datos cifradas "
                "con AES-256 como SQLCipher, y proteger la memoria contra capturas de pantalla involuntarias del sistema operativo mediante FLAG_SECURE."
            ),
            "tips": "Explicar con claridad por qué HTTPS por sí solo no detiene un ataque MITM si el dispositivo tiene un certificado raíz comprometido."
        },
        {
            "num": "Diapositiva 8",
            "time": "09:40 a 11:20 (Duración: 1 minuto 40 segundos)",
            "title": "Integración Segura II: Envío de Datos, Idempotencia y URLs Prefirmadas",
            "visuals": "Diagrama de flujo de una petición con cabecera 'Idempotency-Key' y HMAC-SHA256 (Timestamp + Nonce). Diagrama del flujo de subida de archivos mediante 'Pre-Signed URLs' de S3/Cloud Storage.",
            "script": (
                "Analicemos ahora el segundo mecanismo: el Envío Seguro de Datos hacia la nube. "
                "Cuando un cliente móvil envía información, el backend debe asumir una postura estricta de Cero Confianza. "
                "El servidor jamás debe asumir que los datos recibidos son legítimos o seguros: toda entrada debe pasar por validación rigurosa "
                "de esquemas tipados (DTOs) para neutralizar inyecciones de código. "
                "\n\nPero en movilidad existen dos peligros operativos específicos que debemos dominar: "
                "\n\nEl primero es la duplicación de transacciones críticas debido a redes inestables. Imaginemos que un usuario presiona el botón 'Confirmar Pago': "
                "el servidor procesa el cobro con éxito, pero justo en ese instante la señal 4G del teléfono se corta y la respuesta nunca llega a la app. "
                "El usuario, creyendo que falló, presiona el botón nuevamente. Si el backend no es idempotente, cobrará dos veces. "
                "La solución estándar en ingeniería cloud es implementar la cabecera 'Idempotency-Key'. La app móvil genera un UUID único para esa transacción; "
                "si la conexión se cae y la app reintenta la petición con la misma clave, el backend detecta el identificador y entrega la respuesta exitosa "
                "previamente guardada sin volver a debitar fondos. "
                "\n\nEl segundo peligro son los Ataques de Repetición (Replay Attacks). Para evitar que un atacante copie una petición de transferencia y la envíe "
                "cincuenta veces, firmamos la carga con HMAC-SHA256 utilizando una cabecera de Timestamp y un Nonce criptográfico de un solo uso. "
                "\n\nPor último, cuando la app necesita subir archivos pesados como fotos de perfil o documentos, ¿cómo lo hacemos sin saturar nuestra API ni "
                "exponer credenciales de AWS? Mediante el patrón de 'Pre-Signed URLs'. La app solicita autorización al backend; el backend genera una URL temporal "
                "con expiración de cinco minutos firmada criptográficamente, y la app móvil sube el binario directamente al bucket de almacenamiento en la nube, "
                "garantizando máxima velocidad y mínimo consumo de recursos del servidor."
            ),
            "tips": "El ejemplo del pago duplicado en el ascensor es muy elocuente y conecta inmediatamente con los evaluadores."
        },
        {
            "num": "Diapositiva 9",
            "time": "11:20 a 13:00 (Duración: 1 minuto 40 segundos)",
            "title": "Integración Segura III: Autenticación Remota, OAuth 2.0 con PKCE y Ciclo JWT",
            "visuals": "Diagrama de secuencia completo de OAuth 2.0 + PKCE mostrando code_verifier y code_challenge (SHA-256). Esquema de rotación de tokens (Access Token de 15 min en RAM vs Refresh Token en hardware seguro con Refresh Token Rotation).",
            "script": (
                "Llegamos al pilar supremo de la seguridad en la nube: la Autenticación Remota y la Autorización de usuarios. "
                "\n\nEn aplicaciones web tradicionales, el servidor web almacena un 'Client Secret' en sus variables de entorno para autenticarse con el servidor de identidad. "
                "En una aplicación móvil esto es totalmente imposible: las aplicaciones móviles son, por definición del IETF, 'Clientes Públicos'. "
                "Cualquier secreto que compilemos dentro de un APK o IPA puede ser extraído fácilmente con desensambladores como JADX o Ghidra. "
                "\n\nPor este motivo, el estándar de oro obligatorio a nivel mundial para autenticación móvil es OAuth 2.0 con la extensión PKCE: "
                "Proof Key for Code Exchange (RFC 7636). ¿Cómo funciona PKCE de forma tan brillante? "
                "Antes de abrir la pantalla de inicio de sesión, la app móvil genera un secreto criptográfico aleatorio llamado 'code_verifier'. "
                "A este verificador le aplica una función hash SHA-256, obteniendo un 'code_challenge'. "
                "La app envía únicamente el desafío hash al servidor de autorización a través de una pestaña segura del navegador (como Custom Tabs o ASWebAuthenticationSession). "
                "Cuando el usuario se autentica y el servidor devuelve un código de autorización, un atacante que intercepte ese código no podrá hacer nada con él, "
                "porque el servidor exige que la app presente el 'code_verifier' original en texto claro. Solo la app genuina que inició el flujo lo posee en memoria. "
                "\n\nUna vez autenticada, la app gestiona un par de tokens JWT: un Access Token de corta duración (típicamente 15 minutos), que se conserva únicamente "
                "en la memoria RAM volátil, y un Refresh Token de larga duración resguardado con cifrado de hardware. "
                "Además, implementamos Refresh Token Rotation (RTR): cada vez que se renueva el Access Token, el Refresh Token se invalida y se entrega uno nuevo. "
                "Si un atacante lograra clonar un Refresh Token usado, el servidor detecta el intento de reutilización, reconoce la intrusión y revoca inmediatamente "
                "todas las sesiones activas de ese usuario."
            ),
            "tips": "Mencionar explícitamente el RFC 7636 y los términos técnicos en inglés: code_verifier, code_challenge, Refresh Token Rotation. Transmite dominio absoluto."
        },
        {
            "num": "Diapositiva 10",
            "time": "13:00 a 14:00 (Duración: 1 minuto 00 segundos)",
            "title": "Hardware Keystore/Keychain, Biometría y App Attestation",
            "visuals": "Esquema de las capas de hardware de seguridad: TEE/StrongBox en Android y Secure Enclave en iOS. Flujo de biometría local desencadenando llaves criptográficas. Logos de Google Play Integrity API y Apple App Attest.",
            "script": (
                "Para complementar este esquema de autenticación remota, debemos resolver dos interrogantes finales: "
                "¿dónde guardamos físicamente las llaves y cómo verificamos la integridad del dispositivo? "
                "\n\nPrimero: los secretos y tokens de larga duración jamás deben residir en archivos planos o en la caché ordinaria. "
                "Tanto Android como iOS disponen de subsistemas de hardware criptográfico aislados de la CPU principal: "
                "el Android Keystore respaldado por TEE o chips StrongBox, y el iOS Keychain respaldado por el Secure Enclave. "
                "En estos entornos, las llaves privadas nunca pueden ser leídas por el sistema operativo: el hardware realiza las operaciones "
                "criptográficas en su interior y solo expone la firma resultante. "
                "\n\nSegundo: podemos vincular estas llaves a la Autenticación Biométrica (FaceID o Huella dactilar). "
                "Es vital aclarar que la plantilla biométrica nunca sale del sensor ni se envía a la nube; simplemente actúa como interruptor biométrico local "
                "para desbloquear la llave criptográfica en el enclave seguro. "
                "\n\nY tercero: ¿cómo sabe la nube si la petición proviene de nuestra app original o de un emulador malicioso en un dispositivo rooteado? "
                "Mediante las APIs de atestación de dispositivo: Google Play Integrity y Apple DeviceCheck o App Attest. "
                "Estas APIs generan un token firmado criptográficamente por los servidores de Google o Apple certificando que el binario es auténtico, "
                "que no ha sido modificado con ingeniería inversa y que el sistema operativo no está vulnerado."
            ),
            "tips": "Hacer hincapié en que la biometría NUNCA viaja por la red; es una creencia errónea común que los evaluadores suelen verificar."
        },
        {
            "num": "Diapositiva 11",
            "time": "14:00 a 14:40 (Duración: 40 segundos)",
            "title": "Arquitectura de Referencia End-to-End Integrada",
            "visuals": "Diagrama de arquitectura holístico integrando todos los componentes vistos: Cliente Móvil (Keystore + Pinning) -> API Gateway / BFF -> Microservicios Cloud / BaaS (Auth, DB, Sincronización) -> APIs de Terceros (Pagos, Mapas) con URLs prefirmadas a S3.",
            "script": (
                "En esta lámina consolidamos todos los componentes en una Arquitectura de Referencia Integral. "
                "Observemos cómo convergen armónicamente nuestros tres temas: "
                "la app móvil protegida por Keystore local y SSL Pinning en el consumo de datos; "
                "un canal HTTPS cifrado enviando peticiones con cabeceras de idempotencia y autenticándose mediante OAuth 2.0 y PKCE; "
                "un API Gateway o BFF en la nube que gestiona de forma hermética las APIs de terceros de mapas y pagos; "
                "y una infraestructura BaaS Serverless encargada de la sincronización en tiempo real y el almacenamiento escalable mediante URLs prefirmadas. "
                "Esta es la anatomía exacta de una arquitectura móvil empresarial moderna y segura."
            ),
            "tips": "Apuntar rápidamente con un puntero o el cursor del ratón a los diferentes bloques del diagrama mientras se describe el flujo."
        },
        {
            "num": "Diapositiva 12",
            "time": "14:40 a 15:00 (Duración: 20 segundos)",
            "title": "Conclusiones Clave y Cierre Formal de la Exposición",
            "visuals": "Tres conclusiones en viñetas elegantes: 1. La nube móvil moderna es BaaS y Offline-First. 2. Las APIs de terceros requieren abstracción BFF. 3. La seguridad móvil es Cero Confianza: Pinning, PKCE e Idempotencia. Datos de contacto y cartel de 'Muchas Gracias - Sesión de Preguntas'.",
            "script": (
                "Para concluir: el éxito del software móvil radica en delegar la infraestructura en la nube y potenciar funcionalidades mediante APIs de terceros, "
                "pero asumiendo siempre que el cliente móvil opera en un entorno hostil. "
                "Implementar SSL Pinning en el consumo, idempotencia en el envío y OAuth 2.0 con PKCE en la autenticación "
                "no son características opcionales: son el estándar innegociable de la industria. "
                "\n\nHabiendo alcanzado con exactitud nuestros quince minutos de exposición, les agradezco enormemente su atención "
                "y quedo a su total disposición para responder a las preguntas del honorable jurado. Muchas gracias."
            ),
            "tips": "Sonreír, mirar al cronómetro y al jurado, e invitar con cordialidad a la ronda de preguntas. La puntualidad a los 15:00 dejará una impresión sobresaliente."
        }
    ]

    for slide in slides_info:
        add_h2(f"{slide['num']}: {slide['title']}")
        p_meta = doc.add_paragraph()
        p_meta.paragraph_format.space_after = Pt(4)
        r_tm = p_meta.add_run(f"⏱️ Tiempo Asignado: {slide['time']}\n")
        r_tm.font.bold = True
        r_tm.font.size = Pt(10)
        r_tm.font.color.rgb = COLOR_SECONDARY

        r_vis = p_meta.add_run(f"🎨 Contenido Visual Recomendado: ")
        r_vis.font.bold = True
        r_vis.font.size = Pt(9.5)
        r_vis_txt = p_meta.add_run(f"{slide['visuals']}\n")
        r_vis_txt.font.size = Pt(9.5)

        # Caja del guion textual
        add_callout(
            f"GUIÓN TEXTUAL DEL EXPOSITOR ({slide['num']})",
            slide["script"],
            bg_color="F8FAFC", border_color="0284C7", title_color="0369A1"
        )

        p_tip = doc.add_paragraph()
        p_tip.paragraph_format.space_after = Pt(10)
        r_tip_label = p_tip.add_run("💡 Indicaciones de Escena y Ritmo: ")
        r_tip_label.font.bold = True
        r_tip_label.font.size = Pt(9)
        r_tip_label.font.color.rgb = COLOR_ACCENT
        r_tip_txt = p_tip.add_run(slide["tips"])
        r_tip_txt.font.size = Pt(9)
        r_tip_txt.font.italic = True

    doc.add_page_break()

    # ==========================================
    # PARTE 3: PREGUNTAS FRECUENTES DEL JURADO Y CHECKLIST
    # ==========================================
    add_h1("PARTE 3: Preguntas Frecuentes del Jurado y Checklist de Seguridad")
    doc.add_paragraph(
        "Al concluir los 15 minutos de presentación, el tribunal o los evaluadores suelen abrir un espacio de preguntas y respuestas "
        "para medir la profundidad del expositor más allá de las láminas. A continuación se presentan las seis preguntas más desafiantes "
        "con sus respuestas técnicas estructuradas, seguidas de una matriz de verificación para auditorías de aplicaciones móviles."
    )

    qa_list = [
        (
            "Pregunta 1: ¿Qué sucede si el certificado del servidor expira o debe ser revocado por una brecha de seguridad y tenemos SSL Pinning activo en la app?",
            "Respuesta Técnica: Este es el temido escenario de 'App Bricking'. Si la app solo tiene pineado el certificado expirado, rechazará todas las conexiones y quedará inútil hasta que el usuario descargue una actualización de la tienda, lo cual puede tardar días en revisión. La solución arquitectónica mandatoria es implementar 'Public Key Pinning' en lugar de Certificate Pinning, y contar con al menos un 'Backup Pin' precargado en el código. El Backup Pin es el hash de una clave pública de contingencia que se mantiene guardada fuera de línea en una caja fuerte. Si el certificado activo se compromete, el equipo de infraestructura emite un nuevo certificado utilizando el par de llaves del Backup Pin, permitiendo que la app continúe conectándose sin requerir actualización de emergencia en las tiendas de apps."
        ),
        (
            "Pregunta 2: ¿Por qué en desarrollo móvil no podemos utilizar el flujo estándar de Authorization Code de OAuth 2.0 y es estrictamente obligatorio PKCE?",
            "Respuesta Técnica: El flujo estándar de Authorization Code exige un 'Client Secret' que el cliente debe presentar junto con el código de autorización. En la web tradicional, este secreto se resguarda en el servidor back-end. En una app móvil, el código se distribuye públicamente en millones de dispositivos; cualquier atacante puede descompilar el APK y robar el Client Secret. Además, el código de autorización se redirige a la app mediante Deep Links o esquemas de URL personalizados (custom schemes), los cuales pueden ser interceptados por apps maliciosas en el mismo teléfono. PKCE (RFC 7636) elimina la necesidad de un secreto estático mediante un secreto efímero y dinámico: el 'code_verifier'. Incluso si una app maliciosa roba el código de autorización devuelto en el Deep Link, no puede canjearlo por los tokens porque carece del verificador criptográfico que solo existe en la memoria volátil de la app legítima."
        ),
        (
            "Pregunta 3: En el envío de datos, ¿cómo se diferencia un ataque de denegación de servicio o un replay attack de una reconexión legítima por mala cobertura móvil?",
            "Respuesta Técnica: Se diferencian mediante la combinación de dos cabeceras: 'Idempotency-Key' y una firma HMAC basada en 'Timestamp' y 'Nonce'. La reconexión legítima por señal intermitente reutiliza exactamente la misma 'Idempotency-Key' original dentro de una ventana temporal razonable (ej. últimos 5 minutos). El backend detecta la clave ya procesada en caché Redis y devuelve el resultado guardado sin reejecutar la lógica. En cambio, un Replay Attack malicioso suele ocurrir fuera de la ventana de validez del Timestamp, o con un Nonce ya registrado, provocando que el servidor descarte la petición con error 401/403. Y si se detecta una inundación de peticiones con claves idénticas a una tasa anormal, se activan limitadores de tasa (Rate Limiters) que bloquean la IP o el token del emisor."
        ),
        (
            "Pregunta 4: ¿Por qué no debemos almacenar las API Keys de terceros directamente en el código de la aplicación móvil?",
            "Respuesta Técnica: Porque los ejecutables binarios de apps móviles (archivos .apk, .aab, .ipa) no son cajas negras impenetrables. Son archivos comprimidos que pueden ser abiertos con herramientas de descompilación como JADX, Bytecode Viewer o Ghidra en segundos. Cualquier cadena de texto incrustada en el código, en archivos res/values/strings.xml o incluso en librerías nativas C++ (.so) puede ser extraída fácilmente mediante comandos 'strings'. Si colocamos una clave de API privada de OpenAI, Stripe o Twilio en la app, un atacante la extraerá y consumirá nuestros créditos o accederá a datos confidenciales. La regla arquitectónica es que el cliente móvil solo debe comunicarse con nuestro propio backend (BFF), y nuestro backend es el único que custodia las llaves maestras en un almacén seguro de variables de entorno."
        ),
        (
            "Pregunta 5: ¿Cuál es la diferencia entre autenticación biométrica local y autenticación remota en el servidor?",
            "Respuesta Técnica: La biometría móvil (FaceID, TouchID, BiometricPrompt) es un mecanismo exclusivamente local. El sensor biométrico y el sistema operativo verifican que quien sostiene el teléfono es el dueño físico del dispositivo. Sin embargo, la plantilla facial o dactilar NUNCA se envía al servidor cloud (hacerlo sería una violación gravísima de privacidad y seguridad). La biometría local sirve únicamente como llave de paso para autorizar al chip criptográfico del teléfono (Secure Enclave o StrongBox) a liberar o firmar un token de sesión. Ese token firmado es el que viaja a la nube para la autenticación remota. Por ende, la biometría es autorización de acceso físico local, mientras que la autenticación remota se basa en criptografía asimétrica y tokens JWT."
        ),
        (
            "Pregunta 6: ¿Cómo ayuda el patrón Pre-Signed URL a mejorar el rendimiento y la seguridad al subir archivos pesados?",
            "Respuesta Técnica: Si el móvil subiera una foto de 15 megabytes a través del servidor principal de API, ese servidor tendría que mantener un hilo de conexión abierto durante segundos, consumiendo memoria RAM, ancho de banda y procesamiento para luego reenviar el archivo a un bucket de almacenamiento como Amazon S3 o Google Cloud Storage. Con Pre-Signed URLs, la app envía solo metadatos al backend (nombre, peso, tipo MIME). El backend valida los permisos y genera en milisegundos una URL firmada con expiración corta (ej. 10 minutos) que autoriza la subida de ese archivo específico con esa firma criptográfica. La app realiza un HTTP PUT directo al bucket de la nube. Esto elimina el cuello de botella del backend y evita distribuir credenciales maestras de AWS al cliente móvil."
        )
    ]

    for q, a in qa_list:
        p_q = doc.add_paragraph()
        p_q.paragraph_format.space_before = Pt(8)
        p_q.paragraph_format.space_after = Pt(2)
        r_q = p_q.add_run(q)
        r_q.font.bold = True
        r_q.font.size = Pt(10.5)
        r_q.font.color.rgb = COLOR_PRIMARY

        p_a = doc.add_paragraph()
        p_a.paragraph_format.space_after = Pt(8)
        r_a = p_a.add_run(a)
        r_a.font.size = Pt(9.5)
        r_a.font.color.rgb = RGBColor(0x33, 0x41, 0x55)

    add_h2("Matriz Checklist de Auditoría de Seguridad en Aplicaciones Móviles Conectadas")
    doc.add_paragraph(
        "Esta matriz de verificación sirve como guía práctica para auditar la conformidad de cualquier solución móvil "
        "antes de su paso a producción:"
    )

    tbl_chk = doc.add_table(rows=9, cols=3)
    tbl_chk.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_table_borders(tbl_chk)
    chk_headers = ["Dominio de Control", "Mecanismo Técnico de Seguridad", "Estado de Cumplimiento"]
    for j, h in enumerate(chk_headers):
        cell = tbl_chk.rows[0].cells[j]
        set_cell_background(cell, "0F172A")
        set_cell_margins(cell, 120, 120, 120, 120)
        p = cell.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = p.add_run(h)
        r.font.bold = True
        r.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)
        r.font.size = Pt(9.5)

    chk_rows = [
        ("Consumo de Datos", "Cifrado en tránsito obligatorio mediante TLS 1.3 sin protocolos legados.", "Mandatorio"),
        ("Consumo de Datos", "SSL / Public Key Pinning implementado con al menos un Backup Pin de contingencia.", "Crítico"),
        ("Consumo de Datos", "Caché de datos en reposo cifrada con AES-256 (SQLCipher / EncryptedSharedPreferences).", "Mandatorio"),
        ("Envío de Datos", "Cabecera 'Idempotency-Key' con UUIDv4 en todas las peticiones POST/PUT transaccionales.", "Crítico"),
        ("Envío de Datos", "Firmas HMAC con Timestamp y Nonce para mitigar Replay Attacks en operaciones sensibles.", "Recomendado"),
        ("Envío de Datos", "Carga de archivos masivos delegada mediante Pre-Signed URLs de almacenamiento cloud.", "Mejor Práctica"),
        ("Autenticación Remota", "Protocolo OAuth 2.0 con PKCE (RFC 7636) para flujos de login en navegador seguro.", "Mandatorio"),
        ("Autenticación Remota", "Tokens resguardados en hardware seguro (Android Keystore / iOS Keychain) con RTR activo.", "Crítico")
    ]
    col_w_chk = [Inches(1.8), Inches(3.4), Inches(1.3)]
    for i, row in enumerate(chk_rows):
        tbl_row = tbl_chk.rows[i+1]
        bg = "F8FAFC" if i % 2 == 0 else "FFFFFF"
        for j, val in enumerate(row):
            cell = tbl_row.cells[j]
            cell.width = col_w_chk[j]
            set_cell_background(cell, bg)
            set_cell_margins(cell, 100, 100, 120, 120)
            p = cell.paragraphs[0]
            if j == 2:
                p.alignment = WD_ALIGN_PARAGRAPH.CENTER
                r = p.add_run(val)
                r.font.bold = True
                if val == "Crítico":
                    r.font.color.rgb = RGBColor(0xDC, 0x26, 0x26) # Rojo
                elif val == "Mandatorio":
                    r.font.color.rgb = RGBColor(0x02, 0x84, 0xC7) # Azul
                else:
                    r.font.color.rgb = RGBColor(0x16, 0xA3, 0x4A) # Verde
            else:
                p.alignment = WD_ALIGN_PARAGRAPH.LEFT
                r = p.add_run(val)
                if j == 0:
                    r.font.bold = True
            r.font.size = Pt(9)

    doc.add_paragraph().paragraph_format.space_after = Pt(12)

    # Pie final de documento
    p_end = doc.add_paragraph()
    p_end.paragraph_format.space_before = Pt(16)
    p_end.paragraph_format.space_after = Pt(4)
    p_end.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r_fin = p_end.add_run("— FIN DEL DOCUMENTO TÉCNICO Y PLAN MAESTRO DE PRESENTACIÓN —")
    r_fin.font.bold = True
    r_fin.font.size = Pt(10)
    r_fin.font.color.rgb = COLOR_MUTED

    # Guardar documento en la raíz del workspace
    output_path = r"c:\Users\danie\Desktop\FARMACEUTICA\Servicios_Nube_APIs_Seguridad_Movil_15Min.docx"
    doc.save(output_path)
    print(f"Documento generado exitosamente en: {output_path}")

if __name__ == "__main__":
    create_document()
