import 'package:material_ui/material_ui.dart';

import '../../api_client.dart';
import '../../widgets/common_widgets.dart';

class AdminPage extends StatefulWidget {
  const AdminPage({
    super.key,
    required this.api,
    required this.profile,
    required this.establishment,
    required this.onLogout,
  });

  final ApiClient api;
  final Map<String, dynamic> profile;
  final Map<String, dynamic> establishment;
  final Future<void> Function() onLogout;

  @override
  State<AdminPage> createState() => _AdminPageState();
}

class _AdminPageState extends State<AdminPage> {
  Future<void> _setupMfa() async {
    try {
      final prep = await widget.api.prepareMfa();
      if (!mounted) return;
      final codeCtrl = TextEditingController();
      final ok = await showDialog<bool>(
        context: context,
        builder: (ctx) => AlertDialog(
          title: const Text('Activer MFA'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Clé secrète : ${prep['secret'] ?? prep['cle_secrete'] ?? ''}',
              ),
              const SizedBox(height: 8),
              TextField(
                controller: codeCtrl,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(
                  labelText: 'Code TOTP à 6 chiffres',
                ),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: const Text('Annuler'),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(ctx, true),
              child: const Text('Activer'),
            ),
          ],
        ),
      );
      if (ok == true && codeCtrl.text.trim().isNotEmpty) {
        await widget.api.activateMfa(codeCtrl.text.trim());
        if (mounted) showSuccessSnackBar(context, 'MFA activée avec succès.');
      }
    } catch (e) {
      if (mounted) showErrorSnackBar(context, e);
    }
  }

  Future<void> _editServerUrl() async {
    final ctrl = TextEditingController(text: widget.api.baseUrl);
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Adresse du serveur API'),
        content: TextField(
          controller: ctrl,
          decoration: const InputDecoration(
            labelText: 'URL de base',
            hintText: 'http://10.0.2.2:8000',
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Annuler'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Enregistrer'),
          ),
        ],
      ),
    );
    if (ok == true && ctrl.text.trim().isNotEmpty) {
      await widget.api.setBaseUrl(ctrl.text.trim());
      if (mounted) {
        setState(() {});
        showSuccessSnackBar(context, 'URL mise à jour : ${widget.api.baseUrl}');
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final p = widget.profile;
    final roles = (p['roles'] as List<dynamic>? ?? []).join(', ');
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Card(
          child: ListTile(
            leading: const CircleAvatar(child: Icon(Icons.person)),
            title: Text('${p['prenom']} ${p['nom']}'),
            subtitle: Text(
              '${p['email']}\nRôles : ${roles.isEmpty ? '-' : roles}',
            ),
            trailing: StatusBadge(
              status: p['mfa_active'] == true ? 'ACTIF' : 'INACTIF',
            ),
          ),
        ),
        const SizedBox(height: 8),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            OutlinedButton.icon(
              onPressed: _setupMfa,
              icon: const Icon(Icons.security),
              label: const Text('Configurer MFA'),
            ),
            OutlinedButton.icon(
              onPressed: _editServerUrl,
              icon: const Icon(Icons.dns_outlined),
              label: const Text('Serveur API'),
            ),
            FilledButton.icon(
              onPressed: widget.onLogout,
              icon: const Icon(Icons.logout),
              label: const Text('Se déconnecter'),
            ),
          ],
        ),
      ],
    );
  }
}
