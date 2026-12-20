import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

/// Abre o site assim que houver internet; sem internet, explica e deixa tentar de novo.
class StartPage extends StatefulWidget {
  const StartPage({
    super.key,
    required this.isOnline,
    required this.openSite,
    required this.portuguese,
  });

  final Future<bool> Function() isOnline;
  final Future<void> Function() openSite;
  final bool portuguese;

  @override
  State<StartPage> createState() => _StartPageState();
}

class _StartPageState extends State<StartPage> {
  bool _offline = false;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    _start();
  }

  Future<void> _start() async {
    setState(() => _busy = true);
    final online = await widget.isOnline();
    if (!mounted) return;
    if (online) return widget.openSite();
    setState(() {
      _offline = true;
      _busy = false;
    });
  }

  String _tr(String pt, String en) => widget.portuguese ? pt : en;

  @override
  Widget build(BuildContext context) {
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: SystemUiOverlayStyle.light,
      child: Scaffold(
        backgroundColor: const Color(0xFF1E5A3C),
        body: Center(
          child: _offline
              ? _buildOffline()
              : Image.asset('assets/coin.png', width: 160, height: 160),
        ),
      ),
    );
  }

  Widget _buildOffline() {
    return SingleChildScrollView(
      padding: const EdgeInsets.all(32),
      child: Column(
        children: [
          Image.asset('assets/coin.png', width: 96, height: 96),
          const SizedBox(height: 32),
          Text(
            _tr('Sem internet', 'No internet'),
            style: const TextStyle(
              color: Colors.white,
              fontSize: 28,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 8),
          Text(
            _tr(
              'Confira sua conexão e tente de novo.',
              'Check your connection and try again.',
            ),
            textAlign: TextAlign.center,
            style: const TextStyle(color: Colors.white, fontSize: 17),
          ),
          const SizedBox(height: 32),
          FilledButton(
            style: FilledButton.styleFrom(
              backgroundColor: Colors.white,
              foregroundColor: const Color(0xFF1E5A3C),
              disabledBackgroundColor: Colors.white70,
              minimumSize: const Size(220, 52),
            ),
            onPressed: _busy ? null : _start,
            child: Text(_tr('Tentar de novo', 'Try again')),
          ),
        ],
      ),
    );
  }
}
