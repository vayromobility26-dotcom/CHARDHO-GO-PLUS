import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:chardho_go_plus/screens/auth_screen.dart';

void main() {
  testWidgets('auth screen remains usable on a narrow phone', (tester) async {
    tester.view.physicalSize = const Size(360, 800);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    await tester.pumpWidget(
      const MaterialApp(home: AuthScreen()),
    );

    expect(find.text('Continue with Google'), findsOneWidget);
    expect(find.text('Mobile number'), findsOneWidget);
    expect(find.text('Email'), findsOneWidget);
    final exception = tester.takeException();
    expect(exception, isNull, reason: '$exception');
  });
}
