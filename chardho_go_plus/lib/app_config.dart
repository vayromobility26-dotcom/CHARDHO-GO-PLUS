class AppConfig {
  static const supabaseUrl = String.fromEnvironment('SUPABASE_URL');
  static const supabasePublishableKey =
      String.fromEnvironment('SUPABASE_PUBLISHABLE_KEY');
  static const fastApiBaseUrl = String.fromEnvironment('FASTAPI_BASE_URL');
  static const oauthRedirectUrl =
      'com.chardho.chardho_go_plus://login-callback';

  static String? validate() {
    if (supabaseUrl.isEmpty || supabasePublishableKey.isEmpty) {
      return 'Supabase is not configured. Copy env/development.example.json '
          'to env/development.json and run with '
          '--dart-define-from-file=env/development.json.';
    }

    final uri = Uri.tryParse(supabaseUrl);
    if (uri == null ||
        uri.host.isEmpty ||
        (uri.scheme != 'https' &&
            !(uri.scheme == 'http' &&
                (uri.host == 'localhost' || uri.host == '127.0.0.1')))) {
      return 'SUPABASE_URL must be a valid HTTPS URL.';
    }

    return null;
  }
}
