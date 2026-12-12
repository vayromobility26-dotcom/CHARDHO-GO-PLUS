import 'dart:convert';

import 'package:http/http.dart' as http;
import 'package:supabase_flutter/supabase_flutter.dart';

class FastApiException implements Exception {
  const FastApiException(this.message, {this.statusCode});

  final String message;
  final int? statusCode;

  @override
  String toString() => message;
}

class FastApiClient {
  FastApiClient({
    required this.baseUrl,
    required this._supabase,
    http.Client? httpClient,
  }) : _http = httpClient ?? http.Client();

  final String baseUrl;
  final SupabaseClient _supabase;
  final http.Client _http;

  Future<Object?> requestJson(
    String method,
    String path, {
    Map<String, Object?>? body,
  }) async {
    if (baseUrl.trim().isEmpty) {
      throw const FastApiException(
        'FastAPI is not configured. Set FASTAPI_BASE_URL in the app environment.',
      );
    }

    final base = Uri.tryParse(baseUrl);
    if (base == null ||
        base.host.isEmpty ||
        (base.scheme != 'https' &&
            !(base.scheme == 'http' &&
                (base.host == 'localhost' || base.host == '127.0.0.1')))) {
      throw const FastApiException(
        'FASTAPI_BASE_URL must be a valid HTTPS URL.',
      );
    }

    final relativePath = path.startsWith('/') ? path.substring(1) : path;
    final uri = base.resolve(relativePath);
    final token = _supabase.auth.currentSession?.accessToken;
    final headers = <String, String>{
      'Accept': 'application/json',
      if (body != null) 'Content-Type': 'application/json',
      if (token != null) 'Authorization': 'Bearer $token',
    };

    late final http.Response response;
    try {
      response = await _http
          .send(
            http.Request(method.toUpperCase(), uri)
              ..headers.addAll(headers)
              ..body = body == null ? '' : jsonEncode(body),
          )
          .then(http.Response.fromStream);
    } on http.ClientException catch (error) {
      throw FastApiException('Could not reach the FastAPI service: ${error.message}');
    }

    final decoded = response.body.isEmpty
        ? null
        : _decodeBody(response.body);
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw FastApiException(
        _errorMessage(decoded, response.statusCode),
        statusCode: response.statusCode,
      );
    }
    return decoded;
  }

  Object? _decodeBody(String body) {
    try {
      return jsonDecode(body);
    } on FormatException {
      throw const FastApiException(
        'FastAPI returned a response that was not valid JSON.',
      );
    }
  }

  String _errorMessage(Object? body, int statusCode) {
    if (body is Map<String, dynamic>) {
      final detail = body['detail'] ?? body['message'];
      if (detail is String && detail.isNotEmpty) return detail;
    }
    return 'FastAPI request failed with HTTP $statusCode.';
  }
}
