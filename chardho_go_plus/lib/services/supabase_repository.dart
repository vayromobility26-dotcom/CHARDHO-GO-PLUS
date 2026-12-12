import 'package:supabase_flutter/supabase_flutter.dart';

class SupabaseRepository {
  SupabaseRepository(this._client);

  final SupabaseClient _client;

  Future<void> saveCustomerProfile(User user) async {
    final metadata = user.userMetadata ?? const <String, dynamic>{};
    final fullName = metadata['full_name'] ?? metadata['name'];
    final phone = user.phone ?? metadata['phone'];
    final profile = <String, dynamic>{
      'id': user.id,
      if (user.email != null) 'email': user.email,
      if (fullName is String && fullName.trim().isNotEmpty)
        'full_name': fullName.trim(),
      if (phone is String && phone.trim().isNotEmpty) 'phone': phone.trim(),
    };

    await _client.from('profiles').upsert(profile, onConflict: 'id');
  }

  Future<List<String>> getVehicleTypes() async {
    final rows = await _client
        .from('vehicles')
        .select('vehicle_type')
        .limit(100);
    final types = <String>{};
    for (final row in rows) {
      final type = row['vehicle_type'];
      if (type is String && type.trim().isNotEmpty) {
        types.add(type.trim().toLowerCase());
      }
    }
    return types.toList()..sort();
  }
}
