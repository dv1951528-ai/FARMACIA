import 'package:flutter/material.dart';
import 'api.dart';

void main() => runApp(const FarmaceuticaApp());

class FarmaceuticaApp extends StatelessWidget {
  const FarmaceuticaApp({super.key, this.api});
  final FarmacareApi? api;

  @override
  Widget build(BuildContext context) => MaterialApp(
        debugShowCheckedModeBanner: false,
        title: 'FarmaCare',
        theme: ThemeData(
          useMaterial3: true,
          colorScheme: ColorScheme.fromSeed(
              seedColor: const Color(0xFF187B61),
              primary: const Color(0xFF187B61),
              surface: Colors.white),
          scaffoldBackgroundColor: const Color(0xFFF6F8F7),
          appBarTheme: const AppBarTheme(
              backgroundColor: Colors.white,
              foregroundColor: Color(0xFF263D31),
              elevation: 0),
          inputDecorationTheme: const InputDecorationTheme(
              border: OutlineInputBorder(
                  borderRadius: BorderRadius.all(Radius.circular(8)))),
          filledButtonTheme: FilledButtonThemeData(
              style: FilledButton.styleFrom(
                  shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(6)))),
          outlinedButtonTheme: OutlinedButtonThemeData(
              style: OutlinedButton.styleFrom(
                  shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(6)))),
        ),
        home: CareScreen(api: api),
      );
}

class CareScreen extends StatefulWidget {
  const CareScreen({super.key, this.api});
  final FarmacareApi? api;
  @override
  State<CareScreen> createState() => _CareScreenState();
}

class _CareScreenState extends State<CareScreen> {
  late final FarmacareApi api = widget.api ?? FarmacareApi();
  List<Map<String, dynamic>> patients = [],
      medications = [],
      prescriptions = [],
      alerts = [],
      records = [];
  String? patientId;
  String? error;
  bool loading = true;
  bool saving = false;
  int tab = 0;
  int generation = 0;

  @override
  void initState() {
    super.initState();
    load();
  }

  @override
  void dispose() {
    generation++;
    if (widget.api == null) api.dispose();
    super.dispose();
  }

  Future<void> load() async {
    final current = ++generation;
    setState(() {
      loading = true;
      error = null;
    });
    try {
      final result = await Future.wait([
        api.list('/patients'),
        api.list('/medications'),
        api.list('/prescriptions')
      ]);
      if (!mounted || current != generation) return;
      patients = result[0];
      medications = result[1];
      prescriptions = result[2];
      if (!patients.any((item) => item['id'] == patientId)) patientId = null;
      if (patientId != null) {
        final query = Uri.encodeQueryComponent(patientId!);
        final followup = await Future.wait([
          api.list('/alerts/due?patientId=$query', adherence: true),
          api.list('/adherence?patientId=$query', adherence: true)
        ]);
        if (!mounted || current != generation) return;
        alerts = followup[0];
        records = followup[1];
        records.sort((a, b) => DateTime.parse(b['registeredAt'])
            .compareTo(DateTime.parse(a['registeredAt'])));
      } else {
        alerts = [];
        records = [];
      }
    } catch (_) {
      if (mounted && current == generation) {
        error = 'No se pudo conectar. Revisa tu conexión y vuelve a intentar.';
      }
    } finally {
      if (mounted && current == generation) setState(() => loading = false);
    }
  }

  String medicineName(String? id) =>
      medications.where((item) => item['id'] == id).firstOrNull?['name']
          as String? ??
      'Medicamento';
  String formatDate(String value) {
    final date = DateTime.parse(value).toLocal();
    return '${date.day.toString().padLeft(2, '0')}/${date.month.toString().padLeft(2, '0')} · ${date.hour.toString().padLeft(2, '0')}:${date.minute.toString().padLeft(2, '0')}';
  }

  Future<void> confirm(Map<String, dynamic> alert, String status) async {
    if (saving) return;
    final accepted = await showDialog<bool>(
        context: context,
        builder: (context) => AlertDialog(
              title: const Text('Confirmar dosis'),
              content: Text(
                  '${alert['medicationName']}\n${alert['dose']}\n${formatDate(alert['scheduledAt'])}\n\nRegistrar como ${status == 'taken' ? 'tomada' : 'omitida'}.'),
              actions: [
                TextButton(
                    onPressed: () => Navigator.pop(context, false),
                    child: const Text('Cancelar')),
                FilledButton(
                    onPressed: () => Navigator.pop(context, true),
                    child: const Text('Confirmar'))
              ],
            ));
    if (accepted != true || !mounted || saving) return;
    setState(() => saving = true);
    try {
      await api.record(alert, status);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Dosis registrada correctamente.')));
      await load();
    } catch (exception) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(
            content:
                Text(exception.toString().replaceFirst('Exception: ', ''))));
      }
    } finally {
      if (mounted) setState(() => saving = false);
    }
  }

  Widget empty(IconData icon, String title, String description) => Padding(
        padding: const EdgeInsets.symmetric(vertical: 46, horizontal: 12),
        child: Column(children: [
          Icon(icon, size: 48, color: const Color(0xFF7B9B89)),
          const SizedBox(height: 20),
          Text(title,
              textAlign: TextAlign.center,
              style:
                  const TextStyle(fontSize: 19, fontWeight: FontWeight.w600)),
          const SizedBox(height: 8),
          Text(description,
              textAlign: TextAlign.center,
              style: const TextStyle(color: Color(0xFF78877E), height: 1.6))
        ]),
      );

  Widget metric(String title, String value, Color color) => Expanded(
          child: Container(
        padding: const EdgeInsets.all(16),
        decoration:
            BoxDecoration(color: color, borderRadius: BorderRadius.circular(8)),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(value,
              style:
                  const TextStyle(fontSize: 28, fontWeight: FontWeight.w600)),
          const SizedBox(height: 4),
          Text(title, style: const TextStyle(fontSize: 12))
        ]),
      ));

  @override
  Widget build(BuildContext context) {
    final person =
        patients.where((item) => item['id'] == patientId).firstOrNull;
    final treatments =
        prescriptions.where((item) => item['patientId'] == patientId).toList();
    final taken = records.where((item) => item['status'] == 'taken').length;
    return Scaffold(
      appBar: AppBar(
          title: const Row(children: [
            Icon(Icons.monitor_heart_outlined, color: Color(0xFF187B61)),
            SizedBox(width: 9),
            Text('FarmaCare', style: TextStyle(fontWeight: FontWeight.w700))
          ]),
          actions: [
            IconButton(
                tooltip: 'Actualizar',
                onPressed: loading || saving ? null : load,
                icon: const Icon(Icons.refresh))
          ]),
      bottomNavigationBar: NavigationBar(
          selectedIndex: tab,
          onDestinationSelected: (value) => setState(() => tab = value),
          backgroundColor: Colors.white,
          indicatorColor: const Color(0xFFE2F1E8),
          destinations: const [
            NavigationDestination(
                icon: Icon(Icons.today_outlined),
                selectedIcon: Icon(Icons.today),
                label: 'Mis dosis'),
            NavigationDestination(
                icon: Icon(Icons.medication_outlined),
                selectedIcon: Icon(Icons.medication),
                label: 'Tratamientos'),
            NavigationDestination(icon: Icon(Icons.history), label: 'Historial')
          ]),
      body: SafeArea(
          child: RefreshIndicator(
              onRefresh: load,
              child: ListView(
                  padding: const EdgeInsets.all(24),
                  physics: const AlwaysScrollableScrollPhysics(),
                  children: [
                    const Text('MI SEGUIMIENTO',
                        style: TextStyle(
                            fontSize: 10,
                            fontWeight: FontWeight.w600,
                            color: Color(0xFF749180))),
                    const SizedBox(height: 9),
                    Text(
                        person == null
                            ? 'Cuidado, día a día.'
                            : 'Hola, ${person['name'].toString().split(' ').first}',
                        style: const TextStyle(
                            fontSize: 28, fontWeight: FontWeight.w600)),
                    const SizedBox(height: 7),
                    const Text('Cada dosis cuenta.',
                        style: TextStyle(color: Color(0xFF7B8F82))),
                    const SizedBox(height: 24),
                    DropdownButtonFormField<String>(
                        key: ValueKey(patientId),
                        initialValue: patientId,
                        isExpanded: true,
                        decoration: const InputDecoration(
                            labelText: 'Paciente en seguimiento',
                            prefixIcon: Icon(Icons.person_outline),
                            filled: true,
                            fillColor: Colors.white),
                        items: patients
                            .map((item) => DropdownMenuItem<String>(
                                value: item['id'],
                                child: Text(item['name'],
                                    overflow: TextOverflow.ellipsis)))
                            .toList(),
                        onChanged: loading || saving
                            ? null
                            : (value) {
                                setState(() {
                                  patientId = value;
                                  alerts = [];
                                  records = [];
                                });
                                load();
                              }),
                    const SizedBox(height: 26),
                    if (loading)
                      const Padding(
                          padding: EdgeInsets.all(55),
                          child: Center(child: CircularProgressIndicator()))
                    else if (error != null) ...[
                      empty(Icons.cloud_off_outlined, 'No pudimos actualizar',
                          error!),
                      OutlinedButton.icon(
                          onPressed: load,
                          icon: const Icon(Icons.refresh),
                          label: const Text('Reintentar'))
                    ] else if (patientId == null)
                      empty(
                          Icons.person_outline,
                          patients.isEmpty
                              ? 'Aún no hay pacientes'
                              : 'Selecciona un paciente',
                          patients.isEmpty
                              ? 'No hay pacientes registrados en el centro de atención.'
                              : 'Tus tratamientos aparecerán aquí.')
                    else ...[
                      if (tab == 0) ...[
                        Row(children: [
                          metric('Dosis pendientes', '${alerts.length}',
                              const Color(0xFFECF4EF)),
                          const SizedBox(width: 12),
                          metric(
                              'Tomas registradas',
                              records.isEmpty
                                  ? '—'
                                  : '${(taken / records.length * 100).round()}%',
                              const Color(0xFFEDF1FA))
                        ]),
                        const SizedBox(height: 10),
                        Text('$taken tomadas de ${records.length} registros',
                            style: const TextStyle(
                                fontSize: 11, color: Color(0xFF7B8F82))),
                        const SizedBox(height: 28),
                        const Text('Pendientes de confirmar',
                            style: TextStyle(
                                fontSize: 18, fontWeight: FontWeight.w600)),
                        const SizedBox(height: 16),
                        if (alerts.isEmpty)
                          empty(Icons.task_alt, 'Todo al día',
                              'No hay dosis pendientes de confirmación.'),
                        ...alerts.map((alert) => Container(
                            margin: const EdgeInsets.only(bottom: 14),
                            padding: const EdgeInsets.all(18),
                            decoration: BoxDecoration(
                                color: Colors.white,
                                borderRadius: BorderRadius.circular(8),
                                border:
                                    Border.all(color: const Color(0xFFE0E8E2))),
                            child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(children: [
                                    const Icon(Icons.medication_outlined,
                                        color: Color(0xFF187B61)),
                                    const SizedBox(width: 10),
                                    Expanded(
                                        child: Text(alert['medicationName'],
                                            style: const TextStyle(
                                                fontSize: 17,
                                                fontWeight: FontWeight.w600)))
                                  ]),
                                  const SizedBox(height: 10),
                                  Text(alert['dose']),
                                  const SizedBox(height: 7),
                                  Text(formatDate(alert['scheduledAt']),
                                      style: const TextStyle(
                                          fontSize: 12,
                                          color: Color(0xFF7B8F82))),
                                  const SizedBox(height: 18),
                                  Row(children: [
                                    Expanded(
                                        child: OutlinedButton(
                                            onPressed: saving
                                                ? null
                                                : () =>
                                                    confirm(alert, 'ignored'),
                                            child: const Text('Omitida'))),
                                    const SizedBox(width: 10),
                                    Expanded(
                                        child: FilledButton.icon(
                                            onPressed: saving
                                                ? null
                                                : () => confirm(alert, 'taken'),
                                            icon: const Icon(Icons.check,
                                                size: 18),
                                            label: const Text('Tomada')))
                                  ]),
                                ]))),
                      ],
                      if (tab == 1) ...[
                        const Text('Mis tratamientos',
                            style: TextStyle(
                                fontSize: 21, fontWeight: FontWeight.w600)),
                        const SizedBox(height: 16),
                        if (treatments.isEmpty)
                          empty(Icons.medication_outlined, 'Sin tratamientos',
                              'No hay recetas registradas para este paciente.'),
                        ...treatments.map((rx) => Padding(
                            padding: const EdgeInsets.only(bottom: 14),
                            child: ListTile(
                                contentPadding: const EdgeInsets.all(16),
                                tileColor: Colors.white,
                                shape: RoundedRectangleBorder(
                                    borderRadius: BorderRadius.circular(8)),
                                leading: const Icon(Icons.medication_outlined,
                                    color: Color(0xFF187B61)),
                                title: Text(medicineName(rx['medicationId']),
                                    style: const TextStyle(
                                        fontWeight: FontWeight.w600)),
                                subtitle: Padding(
                                    padding: const EdgeInsets.only(top: 8),
                                    child: Text(
                                        '${rx['dose']}\nCada ${rx['frequencyHours']} horas\nInicio: ${formatDate(rx['startDate'])}${rx['endDate'] != null ? '\nFin: ${formatDate(rx['endDate'])}' : ''}',
                                        style:
                                            const TextStyle(height: 1.7)))))),
                      ],
                      if (tab == 2) ...[
                        const Text('Historial de tomas',
                            style: TextStyle(
                                fontSize: 21, fontWeight: FontWeight.w600)),
                        const SizedBox(height: 16),
                        if (records.isEmpty)
                          empty(Icons.history, 'Aún no hay registros',
                              'Tus confirmaciones de dosis aparecerán aquí.'),
                        ...records.map((record) {
                          final rx = prescriptions
                              .where((item) =>
                                  item['id'] == record['prescriptionId'])
                              .firstOrNull;
                          final confirmed = record['status'] == 'taken';
                          return Column(children: [
                            ListTile(
                                contentPadding:
                                    const EdgeInsets.symmetric(vertical: 8),
                                leading: Icon(
                                    confirmed
                                        ? Icons.check_circle_outline
                                        : Icons.remove_circle_outline,
                                    color: confirmed
                                        ? const Color(0xFF187B61)
                                        : const Color(0xFFB78A44)),
                                title: Text(medicineName(rx?['medicationId'])),
                                subtitle: Text(
                                    '${formatDate(record['scheduledAt'])}\n${confirmed ? 'Tomada' : 'Omitida'}',
                                    style: const TextStyle(height: 1.8)),
                                isThreeLine: true),
                            const Divider(height: 1)
                          ]);
                        }),
                      ],
                    ],
                  ]))),
    );
  }
}
