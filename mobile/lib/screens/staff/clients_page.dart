import 'package:material_ui/material_ui.dart';

import '../../api_client.dart';
import '../../widgets/common_widgets.dart';

class ClientsPage extends StatefulWidget {
  const ClientsPage({super.key, required this.api, required this.establishment});

  final ApiClient api;
  final Map<String, dynamic> establishment;

  @override
  State<ClientsPage> createState() => _ClientsPageState();
}

class _ClientsPageState extends State<ClientsPage> {
  bool loading = true;
  String? error;
  List<dynamic> clients = [];
  final searchCtrl = TextEditingController();

  String get estabId => widget.establishment['id'].toString();

  @override
  void initState() {
    super.initState();
    load();
  }

  @override
  void dispose() {
    searchCtrl.dispose();
    super.dispose();
  }

  Future<void> load() async {
    setState(() {
      loading = true;
      error = null;
    });
    try {
      final res = await widget.api.clients(
        estabId,
        search: searchCtrl.text.trim().isEmpty ? null : searchCtrl.text.trim(),
      );
      clients = res['elements'] as List<dynamic>? ?? [];
    } catch (e) {
      error = e.toString().replaceFirst('Exception: ', '');
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  Future<void> _openClientForm([Map<String, dynamic>? existing]) async {
    final nom = TextEditingController(text: existing?['nom']?.toString() ?? '');
    final prenom = TextEditingController(text: existing?['prenom']?.toString() ?? '');
    final email = TextEditingController(text: existing?['email']?.toString() ?? '');
    final phone = TextEditingController(text: existing?['telephone']?.toString() ?? '');
    final nationality = TextEditingController(text: existing?['nationalite']?.toString() ?? '');
    final address = TextEditingController(text: existing?['adresse']?.toString() ?? '');

    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(existing == null ? 'Nouveau client' : 'Modifier client'),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(controller: nom, decoration: const InputDecoration(labelText: 'Nom *')),
              const SizedBox(height: 8),
              TextField(controller: prenom, decoration: const InputDecoration(labelText: 'Prénom *')),
              const SizedBox(height: 8),
              TextField(
                controller: email,
                keyboardType: TextInputType.emailAddress,
                decoration: const InputDecoration(labelText: 'Courriel'),
              ),
              const SizedBox(height: 8),
              TextField(
                controller: phone,
                keyboardType: TextInputType.phone,
                decoration: const InputDecoration(labelText: 'Téléphone'),
              ),
              const SizedBox(height: 8),
              TextField(controller: nationality, decoration: const InputDecoration(labelText: 'Nationalité')),
              const SizedBox(height: 8),
              TextField(controller: address, decoration: const InputDecoration(labelText: 'Adresse')),
            ],
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('Annuler')),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('Enregistrer')),
        ],
      ),
    );
    if (ok != true || nom.text.trim().isEmpty || prenom.text.trim().isEmpty) return;

    final body = <String, dynamic>{
      'nom': nom.text.trim(),
      'prenom': prenom.text.trim(),
      if (email.text.trim().isNotEmpty) 'email': email.text.trim(),
      if (phone.text.trim().isNotEmpty) 'telephone': phone.text.trim(),
      if (nationality.text.trim().isNotEmpty) 'nationalite': nationality.text.trim(),
      if (address.text.trim().isNotEmpty) 'adresse': address.text.trim(),
    };

    try {
      if (existing == null) {
        final res = await widget.api.createClient(estabId, body);
        final duplicates = res['doublons_potentiels'] as List<dynamic>? ?? [];
        if (mounted) {
          showSuccessSnackBar(
            context,
            duplicates.isEmpty
                ? 'Client créé.'
                : 'Client créé (${duplicates.length} doublon(s) potentiel(s)).',
          );
        }
      } else {
        await widget.api.updateClient(estabId, existing['id'].toString(), body);
        if (mounted) showSuccessSnackBar(context, 'Client mis à jour.');
      }
      await load();
    } catch (e) {
      if (mounted) showErrorSnackBar(context, e);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
            child: TextField(
              controller: searchCtrl,
              decoration: InputDecoration(
                labelText: 'Rechercher un client',
                prefixIcon: const Icon(Icons.search),
                suffixIcon: IconButton(
                  icon: const Icon(Icons.clear),
                  onPressed: () {
                    searchCtrl.clear();
                    load();
                  },
                ),
              ),
              onSubmitted: (_) => load(),
            ),
          ),
          Expanded(
            child: loading
                ? const Center(child: CircularProgressIndicator())
                : error != null
                    ? ErrorView(message: error!, onRetry: load)
                    : RefreshIndicator(
                        onRefresh: load,
                        child: clients.isEmpty
                            ? ListView(
                                padding: const EdgeInsets.all(16),
                                children: const [EmptyStateCard(message: 'Aucun client trouvé.')],
                              )
                            : ListView.builder(
                                padding: const EdgeInsets.all(16),
                                itemCount: clients.length,
                                itemBuilder: (_, i) {
                                  final c = clients[i] as Map<String, dynamic>;
                                  return Card(
                                    child: ListTile(
                                      leading: CircleAvatar(
                                        child: Text(
                                          (c['prenom']?.toString() ?? 'C').substring(0, 1).toUpperCase(),
                                        ),
                                      ),
                                      title: Text('${c['prenom']} ${c['nom']}'),
                                      subtitle: Text(
                                        [c['telephone'], c['email'], c['nationalite']]
                                            .where((e) => e != null && e.toString().isNotEmpty)
                                            .join(' • '),
                                      ),
                                      trailing: IconButton(
                                        icon: const Icon(Icons.edit_outlined),
                                        onPressed: () => _openClientForm(c),
                                      ),
                                    ),
                                  );
                                },
                              ),
                      ),
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => _openClientForm(),
        icon: const Icon(Icons.person_add),
        label: const Text('Client'),
      ),
    );
  }
}
