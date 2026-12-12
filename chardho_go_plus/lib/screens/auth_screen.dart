import 'dart:io';

import 'package:flutter/material.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../app_config.dart';
import '../app_theme.dart';

class AuthScreen extends StatefulWidget {
  const AuthScreen({super.key});

  @override
  State<AuthScreen> createState() => _AuthScreenState();
}

class _AuthScreenState extends State<AuthScreen> {
  final _formKey = GlobalKey<FormState>();
  final _nameController = TextEditingController();
  final _phoneController = TextEditingController();
  final _emailController = TextEditingController();
  final _codeController = TextEditingController();
  bool _isRegistration = false;
  bool _codeSent = false;
  bool _busy = false;
  String? _message;
  bool _messageIsError = false;

  @override
  void dispose() {
    _nameController.dispose();
    _phoneController.dispose();
    _emailController.dispose();
    _codeController.dispose();
    super.dispose();
  }

  String _friendlyError(Object error) {
    if (error is SocketException || error is HttpException) {
      return 'Could not reach Supabase. Check your internet connection and retry.';
    }
    if (error is AuthException) return error.message;
    if (error is PostgrestException) {
      return 'Your account was verified, but your profile could not be saved. '
          'Check the profiles table permissions: ${error.message}';
    }
    return error.toString().replaceFirst('Exception: ', '');
  }

  Future<void> _sendCode() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() {
      _busy = true;
      _message = null;
    });

    try {
      await Supabase.instance.client.auth.signInWithOtp(
        email: _emailController.text.trim(),
        shouldCreateUser: _isRegistration,
        data: {
          if (_isRegistration) 'full_name': _nameController.text.trim(),
          'phone': '+91${_phoneController.text.trim()}',
        },
      );
      if (!mounted) return;
      setState(() {
        _codeSent = true;
        _message = 'A secure verification code was sent to your email.';
      });
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _message = _friendlyError(error);
        _messageIsError = true;
      });
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _verifyCode() async {
    final code = _codeController.text.trim();
    if (!RegExp(r'^\d{6}$').hasMatch(code)) {
      setState(() {
        _message = 'Enter the 6-digit code from your email.';
        _messageIsError = true;
      });
      return;
    }
    setState(() {
      _busy = true;
      _message = null;
    });
    try {
      await Supabase.instance.client.auth.verifyOTP(
        email: _emailController.text.trim(),
        token: code,
        type: OtpType.email,
      );
      // AuthGate reacts to Supabase's auth state stream and loads the app.
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _message = _friendlyError(error);
        _messageIsError = true;
      });
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _signInWithGoogle() async {
    setState(() {
      _busy = true;
      _message = null;
    });
    try {
      final launched = await Supabase.instance.client.auth.signInWithOAuth(
        OAuthProvider.google,
        redirectTo: AppConfig.oauthRedirectUrl,
        queryParams: const {'prompt': 'select_account'},
      );
      if (!launched) {
        throw Exception('Could not open Google sign-in. Please try again.');
      }
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _message = _friendlyError(error);
        _messageIsError = true;
      });
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  void _switchMode() {
    setState(() {
      _isRegistration = !_isRegistration;
      _codeSent = false;
      _message = null;
      _messageIsError = false;
      _codeController.clear();
    });
  }

  @override
  Widget build(BuildContext context) {
    final width = MediaQuery.sizeOf(context).width;
    return Scaffold(
      body: DecoratedBox(
        decoration: const BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [AppTheme.ink, Color(0xFF15244A), Color(0xFF0B1431)],
          ),
        ),
        child: SafeArea(
          child: Center(
            child: SingleChildScrollView(
              padding: EdgeInsets.symmetric(
                horizontal: width < 380 ? 18 : 26,
                vertical: 24,
              ),
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 470),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const _BrandHeader(),
                    const SizedBox(height: 34),
                    Text(
                      'YOUR CITY. YOUR RIDE.',
                      style: Theme.of(context).textTheme.labelLarge?.copyWith(
                        color: AppTheme.marigold,
                        fontWeight: FontWeight.w800,
                        letterSpacing: 1.8,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Text(
                      'Good journeys\nstart right here.',
                      style: Theme.of(context).textTheme.headlineLarge?.copyWith(
                        color: Colors.white,
                        fontSize: width < 360 ? 32 : 38,
                      ),
                    ),
                    const SizedBox(height: 10),
                    Text(
                      'Bikes, autos and cabs — all just a tap away in Hindupur.',
                      style: TextStyle(
                        color: Colors.white.withValues(alpha: 0.72),
                        height: 1.5,
                      ),
                    ),
                    const SizedBox(height: 24),
                    Card(
                      elevation: 18,
                      shadowColor: Colors.black.withValues(alpha: 0.2),
                      child: Padding(
                        padding: EdgeInsets.all(width < 380 ? 19 : 24),
                        child: Form(
                          key: _formKey,
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              Text(
                                _codeSent
                                    ? 'Verify your email'
                                    : _isRegistration
                                    ? 'Create your account'
                                    : 'Your next ride is waiting.',
                                style: Theme.of(context).textTheme.headlineMedium
                                    ?.copyWith(fontSize: 24),
                              ),
                              const SizedBox(height: 7),
                              Text(
                                _codeSent
                                    ? 'Enter the 6-digit code sent to ${_emailController.text.trim()}.'
                                    : 'Sign in securely with email or Google.',
                                style: const TextStyle(
                                  color: AppTheme.muted,
                                  height: 1.45,
                                ),
                              ),
                              const SizedBox(height: 20),
                              if (!_codeSent) ...[
                                if (_isRegistration) ...[
                                  _label('Full name'),
                                  TextFormField(
                                    controller: _nameController,
                                    textCapitalization: TextCapitalization.words,
                                    textInputAction: TextInputAction.next,
                                    decoration: const InputDecoration(
                                      hintText: 'Your name',
                                      prefixIcon: Icon(Icons.person_outline),
                                    ),
                                    validator: (value) {
                                      if (!_isRegistration) return null;
                                      if ((value ?? '').trim().length < 2) {
                                        return 'Enter your name (at least 2 characters).';
                                      }
                                      return null;
                                    },
                                  ),
                                  const SizedBox(height: 14),
                                ],
                                _label('Mobile number'),
                                TextFormField(
                                  controller: _phoneController,
                                  keyboardType: TextInputType.phone,
                                  textInputAction: TextInputAction.next,
                                  maxLength: 10,
                                  decoration: const InputDecoration(
                                    hintText: '10-digit mobile number',
                                    prefixText: '+91  ',
                                    prefixIcon: Icon(Icons.phone_outlined),
                                    counterText: '',
                                  ),
                                  validator: (value) {
                                    if (!RegExp(r'^[6-9]\d{9}$')
                                        .hasMatch((value ?? '').trim())) {
                                      return 'Enter a valid 10-digit Indian number.';
                                    }
                                    return null;
                                  },
                                ),
                                const SizedBox(height: 14),
                                _label('Email'),
                                TextFormField(
                                  controller: _emailController,
                                  keyboardType: TextInputType.emailAddress,
                                  textInputAction: TextInputAction.done,
                                  autofillHints: const [AutofillHints.email],
                                  decoration: const InputDecoration(
                                    hintText: 'you@example.com',
                                    prefixIcon: Icon(Icons.mail_outline),
                                  ),
                                  validator: (value) {
                                    if (!RegExp(
                                      r'^[^\s@]+@[^\s@]+\.[^\s@]+$',
                                    ).hasMatch((value ?? '').trim())) {
                                      return 'Enter a valid email address.';
                                    }
                                    return null;
                                  },
                                ),
                              ] else
                                TextFormField(
                                  controller: _codeController,
                                  keyboardType: TextInputType.number,
                                  textInputAction: TextInputAction.done,
                                  maxLength: 6,
                                  autofocus: true,
                                  decoration: const InputDecoration(
                                    hintText: '6-digit code',
                                    prefixIcon: Icon(Icons.lock_outline),
                                    counterText: '',
                                  ),
                                ),
                              const SizedBox(height: 16),
                              FilledButton(
                                onPressed: _busy
                                    ? null
                                    : _codeSent
                                    ? _verifyCode
                                    : _sendCode,
                                style: FilledButton.styleFrom(
                                  backgroundColor: AppTheme.marigold,
                                  foregroundColor: AppTheme.ink,
                                  minimumSize: const Size.fromHeight(52),
                                  textStyle: const TextStyle(
                                    fontWeight: FontWeight.w800,
                                    fontSize: 15,
                                  ),
                                  shape: RoundedRectangleBorder(
                                    borderRadius: BorderRadius.circular(12),
                                  ),
                                ),
                                child: _busy
                                    ? const SizedBox(
                                        height: 20,
                                        width: 20,
                                        child: CircularProgressIndicator(
                                          strokeWidth: 2,
                                        ),
                                      )
                                    : Text(
                                        _codeSent
                                            ? 'Verify & continue'
                                            : 'Continue with email',
                                      ),
                              ),
                              if (_codeSent)
                                TextButton(
                                  onPressed: _busy
                                      ? null
                                      : () => setState(() {
                                          _codeSent = false;
                                          _codeController.clear();
                                          _message = null;
                                        }),
                                  child: const Text('Change email or mobile'),
                                )
                              else ...[
                                const _OrDivider(),
                                OutlinedButton.icon(
                                  onPressed: _busy ? null : _signInWithGoogle,
                                  icon: const _GoogleMark(),
                                  label: const Text('Continue with Google'),
                                  style: OutlinedButton.styleFrom(
                                    foregroundColor: AppTheme.ink,
                                    minimumSize: const Size.fromHeight(51),
                                    side: const BorderSide(
                                      color: Color(0xFFDFE4ED),
                                    ),
                                    shape: RoundedRectangleBorder(
                                      borderRadius: BorderRadius.circular(12),
                                    ),
                                  ),
                                ),
                                const SizedBox(height: 8),
                                TextButton(
                                  onPressed: _busy ? null : _switchMode,
                                  child: Text(
                                    _isRegistration
                                        ? 'Already have an account? Sign in'
                                        : 'New to CHARDHO GO+? Create an account',
                                    textAlign: TextAlign.center,
                                  ),
                                ),
                              ],
                              if (_message != null) ...[
                                const SizedBox(height: 8),
                                Semantics(
                                  liveRegion: true,
                                  child: Text(
                                    _message!,
                                    textAlign: TextAlign.center,
                                    style: TextStyle(
                                      color: _messageIsError
                                          ? Theme.of(context).colorScheme.error
                                          : AppTheme.leaf,
                                      fontSize: 13,
                                    ),
                                  ),
                                ),
                              ],
                            ],
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(height: 22),
                    Center(
                      child: Text(
                        'Hindupur, Andhra Pradesh  ·  Clear fares upfront',
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          color: Colors.white.withValues(alpha: 0.6),
                          fontSize: 12,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _label(String text) => Padding(
    padding: const EdgeInsets.only(bottom: 6),
    child: Text(
      text,
      style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13),
    ),
  );
}

class _BrandHeader extends StatelessWidget {
  const _BrandHeader();

  @override
  Widget build(BuildContext context) {
    final showCity = MediaQuery.sizeOf(context).width >= 420;
    return Row(
      children: [
        Container(
          height: 44,
          width: 44,
          decoration: BoxDecoration(
            color: AppTheme.marigold,
            borderRadius: BorderRadius.circular(13),
          ),
          child: const Icon(Icons.directions_bike, color: AppTheme.ink),
        ),
        const SizedBox(width: 11),
        const Text(
          'CHARDHO ',
          style: TextStyle(
            color: Colors.white,
            fontSize: 18,
            fontWeight: FontWeight.w800,
            letterSpacing: -0.4,
          ),
        ),
        const Text(
          'GO+',
          style: TextStyle(
            color: AppTheme.marigold,
            fontSize: 18,
            fontWeight: FontWeight.w800,
          ),
        ),
        if (showCity) ...[
          const Spacer(),
          const Icon(Icons.location_on, size: 16, color: Color(0xFF78E2B4)),
          const SizedBox(width: 4),
          const Text(
            'Hindupur',
            style: TextStyle(color: Colors.white70, fontSize: 12),
          ),
        ],
      ],
    );
  }
}

class _OrDivider extends StatelessWidget {
  const _OrDivider();

  @override
  Widget build(BuildContext context) {
    return const Padding(
      padding: EdgeInsets.symmetric(vertical: 14),
      child: Row(
        children: [
          Expanded(child: Divider()),
          Padding(
            padding: EdgeInsets.symmetric(horizontal: 12),
            child: Text(
              'or continue with',
              style: TextStyle(color: AppTheme.muted, fontSize: 12),
            ),
          ),
          Expanded(child: Divider()),
        ],
      ),
    );
  }
}

class _GoogleMark extends StatelessWidget {
  const _GoogleMark();

  @override
  Widget build(BuildContext context) {
    return const Text(
      'G',
      style: TextStyle(
        color: Color(0xFF4285F4),
        fontWeight: FontWeight.w900,
        fontSize: 19,
      ),
    );
  }
}
