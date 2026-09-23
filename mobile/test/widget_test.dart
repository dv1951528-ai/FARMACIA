import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:farmaceutica_mobile/api.dart';
import 'package:farmaceutica_mobile/main.dart';

void main() {
  testWidgets('Empty state and three navigation destinations render',
      (tester) async {
    final api =
        FarmacareApi(client: MockClient((_) async => http.Response('[]', 200)));
    await tester.pumpWidget(FarmaceuticaApp(api: api));
    await tester.pumpAndSettle();
    expect(find.text('FarmaCare'), findsOneWidget);
    expect(find.text('Aún no hay pacientes'), findsOneWidget);
    expect(find.byType(NavigationDestination), findsNWidgets(3));
    api.dispose();
  });

  test('A failed dose registration is never treated as success', () async {
    final api = FarmacareApi(
        client: MockClient(
            (_) async => http.Response(jsonEncode({'message': 'Error'}), 500)));
    await expectLater(
        api.record(
            {'prescriptionId': 'rx', 'scheduledAt': '2026-09-21T00:00:00Z'},
            'taken'),
        throwsException);
    api.dispose();
  });

  testWidgets(
      'Selecting a patient scopes doses and a confirmation updates history',
      (tester) async {
    tester.view.physicalSize = const Size(390, 844);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    final scheduledAt =
        DateTime.now().subtract(const Duration(hours: 1)).toIso8601String();
    var registered = false;
    final api = FarmacareApi(client: MockClient((request) async {
      if (request.method == 'POST') {
        final body = jsonDecode(request.body);
        expect(body['prescriptionId'], 'rx-1');
        expect(body['status'], 'taken');
        registered = true;
        return http.Response('{}', 201);
      }
      final path = request.url.path;
      if (path == '/alerts/due' || path == '/adherence') {
        expect(request.url.queryParameters['patientId'], 'p-1');
      }
      final fixtures = {
        '/patients': [
          {
            'id': 'p-1',
            'name': 'Paciente de prueba',
            'contact': 'test@example.com'
          }
        ],
        '/medications': [
          {'id': 'm-1', 'name': 'Ejemplo A'}
        ],
        '/prescriptions': [
          {
            'id': 'rx-1',
            'patientId': 'p-1',
            'medicationId': 'm-1',
            'dose': 'Dosis ficticia',
            'frequencyHours': 8,
            'startDate': scheduledAt
          }
        ],
        '/alerts/due': registered
            ? []
            : [
                {
                  'prescriptionId': 'rx-1',
                  'medicationName': 'Ejemplo A',
                  'dose': 'Dosis ficticia',
                  'scheduledAt': scheduledAt
                }
              ],
        '/adherence': registered
            ? [
                {
                  'prescriptionId': 'rx-1',
                  'scheduledAt': scheduledAt,
                  'registeredAt': scheduledAt,
                  'status': 'taken'
                }
              ]
            : [],
      };
      return http.Response(jsonEncode(fixtures[path] ?? []), 200);
    }));
    await tester.pumpWidget(FarmaceuticaApp(api: api));
    await tester.pumpAndSettle();
    await tester.tap(find.byType(DropdownButtonFormField<String>));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Paciente de prueba').last);
    await tester.pumpAndSettle();
    expect(find.text('Ejemplo A'), findsOneWidget);
    await tester.ensureVisible(find.text('Tomada'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Tomada'));
    await tester.pumpAndSettle();
    expect(registered, isFalse);
    await tester.tap(find.text('Confirmar'));
    await tester.pumpAndSettle();
    expect(registered, isTrue);
    await tester.tap(find.text('Historial'));
    await tester.pumpAndSettle();
    expect(find.text('Ejemplo A'), findsOneWidget);
    expect(find.textContaining('Tomada'), findsOneWidget);
    api.dispose();
  });
}
