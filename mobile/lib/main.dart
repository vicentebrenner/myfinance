import 'dart:io';
import 'dart:ui';

import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import 'start_page.dart';

const _channel = MethodChannel('myfinance/site');

void main() =>
    runApp(const MyFinanceApp(isOnline: _isOnline, openSite: _openSite));

Future<bool> _isOnline() async {
  try {
    final found = await InternetAddress.lookup('myfinance.vicentebrenner.com')
        .timeout(const Duration(seconds: 8));
    return found.isNotEmpty;
  } catch (_) {
    return false;
  }
}

Future<void> _openSite() => _channel.invokeMethod('open');

class MyFinanceApp extends StatelessWidget {
  const MyFinanceApp({
    super.key,
    required this.isOnline,
    required this.openSite,
  });

  final Future<bool> Function() isOnline;
  final Future<void> Function() openSite;

  static const green = Color(0xFF1E5A3C);

  @override
  Widget build(BuildContext context) {
    final portuguese = PlatformDispatcher.instance.locale.languageCode == 'pt';
    return MaterialApp(
      title: 'MyFinance',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(colorSchemeSeed: green),
      home: StartPage(
        isOnline: isOnline,
        openSite: openSite,
        portuguese: portuguese,
      ),
    );
  }
}
