import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:myfinance/start_page.dart';

void main() {
  late bool online;
  late int opened;

  Widget page({bool portuguese = true}) => MaterialApp(
    home: StartPage(
      isOnline: () async => online,
      openSite: () async => opened++,
      portuguese: portuguese,
    ),
  );

  setUp(() => opened = 0);

  testWidgets('opens the site when there is internet', (tester) async {
    online = true;
    await tester.pumpWidget(page());
    await tester.pump();
    expect(opened, 1);
    expect(find.text('Sem internet'), findsNothing);
  });

  testWidgets('explains the lack of internet and opens on retry', (
    tester,
  ) async {
    online = false;
    await tester.pumpWidget(page());
    await tester.pump();
    expect(find.text('Sem internet'), findsOneWidget);
    expect(opened, 0);

    await tester.tap(find.text('Tentar de novo'));
    await tester.pump();
    expect(opened, 0);

    online = true;
    await tester.tap(find.text('Tentar de novo'));
    await tester.pump();
    expect(opened, 1);
  });

  testWidgets('speaks English on other phones', (tester) async {
    online = false;
    await tester.pumpWidget(page(portuguese: false));
    await tester.pump();
    expect(find.text('No internet'), findsOneWidget);
  });
}
