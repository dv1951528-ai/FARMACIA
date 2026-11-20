import 'dart:convert';
import 'package:http/http.dart' as http;
import 'config.dart';

class FarmacareApi {
  FarmacareApi({http.Client? client}) : client = client ?? http.Client();
  final http.Client client;

  Future<List<Map<String, dynamic>>> list(String path,
      {bool adherence = false}) async {
    final base =
        adherence ? ApiConfig.adherenceBaseUrl : ApiConfig.inventoryBaseUrl;
    final response = await client
        .get(Uri.parse('$base$path'))
        .timeout(const Duration(seconds: 12));
    if (response.statusCode != 200) {
      throw Exception('No se pudieron cargar los datos.');
    }
    return (jsonDecode(response.body) as List).cast<Map<String, dynamic>>();
  }

  Future<void> record(Map<String, dynamic> alert, String status,
      {String notes = ''}) async {
    final response = await client
        .post(
          Uri.parse('${ApiConfig.adherenceBaseUrl}/adherence'),
          headers: {'Content-Type': 'application/json'},
          body: jsonEncode({
            'prescriptionId': alert['prescriptionId'],
            'scheduledAt': alert['scheduledAt'],
            'status': status,
            'notes': notes.trim()
          }),
        )
        .timeout(const Duration(seconds: 12));
    if (response.statusCode != 201) {
      throw Exception(response.statusCode == 409
          ? 'Esta dosis ya fue registrada.'
          : 'No se pudo registrar la dosis. Intenta de nuevo.');
    }
  }

  void dispose() => client.close();
}
