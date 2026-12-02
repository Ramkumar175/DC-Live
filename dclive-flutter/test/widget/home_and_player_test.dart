import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:dclive/app.dart';

void main() {
  testWidgets('DCLive app renders Home hero banner', (tester) async {
    await tester.pumpWidget(
      const ProviderScope(
        child: DCLiveApp(),
      ),
    );
    await tester.pump();
    expect(find.text('DCLive'), findsWidgets);
  });
}
