class ApiConfig {
  static const inventoryBaseUrl = String.fromEnvironment(
    'INVENTORY_API_URL',
    defaultValue: 'http://10.0.2.2:4001',
  );

  static const adherenceBaseUrl = String.fromEnvironment(
    'ADHERENCE_API_URL',
    defaultValue: 'http://10.0.2.2:4002',
  );
}
