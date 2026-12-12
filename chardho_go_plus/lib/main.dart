import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import 'app_config.dart';
import 'app_theme.dart';
import 'screens/auth_screen.dart';
import 'screens/home_screen.dart';
import 'services/supabase_repository.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final configError = AppConfig.validate();
  if (configError == null) {
    await Supabase.initialize(
      url: AppConfig.supabaseUrl,
      publishableKey: AppConfig.supabasePublishableKey,
      authOptions: const FlutterAuthClientOptions(
        authFlowType: AuthFlowType.pkce,
      ),
    );
  }
  runApp(ChardhoGoPlusApp(configError: configError));
}

class ChardhoGoPlusApp extends StatelessWidget {
  const ChardhoGoPlusApp({super.key, this.configError});

  final String? configError;

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'CHARDHO GO+',
      debugShowCheckedModeBanner: false,
      theme: AppTheme.light,
      home: configError == null
          ? const AuthGate()
          : ConfigurationScreen(message: configError!),
    );
  }
}

class AuthGate extends StatelessWidget {
  const AuthGate({super.key});

  @override
  Widget build(BuildContext context) {
    final client = Supabase.instance.client;
    return StreamBuilder<AuthState>(
      stream: client.auth.onAuthStateChange,
      initialData: AuthState(
        AuthChangeEvent.initialSession,
        client.auth.currentSession,
      ),
      builder: (context, snapshot) {
        final session = snapshot.data?.session;
        if (session == null) return const AuthScreen();
        return HomeScreen(
          key: ValueKey(session.user.id),
          repository: SupabaseRepository(client),
          user: session.user,
        );
      },
    );
  }
}

class ConfigurationScreen extends StatelessWidget {
  const ConfigurationScreen({super.key, required this.message});

  final String message;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(28),
          child: Text(message, textAlign: TextAlign.center),
        ),
      ),
    );
  }
}
