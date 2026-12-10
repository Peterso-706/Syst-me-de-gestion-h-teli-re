import 'dart:convert';

import 'package:material_ui/material_ui.dart';

import '../../api_client.dart';
import '../../utils/formatters.dart';
import '../../widgets/common_widgets.dart';

class AuditPage extends StatefulWidget {
  const AuditPage({super.key, required this.api, required this.establishment});

  final ApiClient api;
  final Map<String, dynamic> establishment;

  @override
  State<AuditPage> createState() => _AuditPageState();
}

class _AuditPageState extends State<AuditPage> {
  final actionCtrl = TextEditingController();
  final resourceCtrl = TextEditingController();
  final resultCtrl = TextEditingController();

  bool loading = true;
  String? error;
  int page = 1;
  int total = 0;
  List<dynamic> entries = [];

  String get estabId => widget.establishment['id'].toString();
  int get totalPages => total == 0 ? 1 : (total / 50).ceil();

  @override
  void initState() {
    super.initState();
    load();
  }

  @override
  void dispose() {
    actionCtrl.dispose();
    resourceCtrl.dispose();
    resultCtrl.dispose();
    super.dispose();
  }

  Future<void> load({bool resetPage = false}) async {
    if (resetPage) page = 1;
    setState(() {
      loading = true;
      error = null;
    });
    try {
      final response = await widget.api.establishmentAuditLogs(
        estabId,
        page: page,
        taille: 50,
        action: actionCtrl.text.trim().isEmpty ? null : actionCtrl.text.trim(),
        ressource: resourceCtrl.text.trim().isEmpty
            ? null
            : resourceCtrl.text.trim(),
        resultat: resultCtrl.text.trim().isEmpty
            ? null
            : resultCtrl.text.trim(),
      );
      entries = response['elements'] as List<dynamic>? ?? [];
      total = response['total'] as int? ?? entries.length;
    } catch (e) {
      error = e.toString().replaceFirst('Exception: ', '');
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  Future<void> _showDetails(Map<String, dynamic> item) async {
    final details = item['details_json'];
    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('${item['action']} — ${item['ressource']}'),
        content: SingleChildScrollView(
          child: SelectableText(
            const JsonEncoder.withIndent('  ')
                .convert(details ?? <String, dynamic>{}),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('Fermer'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(12, 12, 12, 4),
          child: Column(
            children: [
              TextField(
                controller: actionCtrl,
                decoration: const InputDecoration(
                  labelText: 'Filtrer par action',
                  prefixIcon: Icon(Icons.search),
                ),
                onSubmitted: (_) => load(resetPage: true),
              ),
              const SizedBox(height: 8),
              Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: resourceCtrl,
                      decoration: const InputDecoration(labelText: 'Ressource'),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: TextField(
                      controller: resultCtrl,
                      decoration: const InputDecoration(labelText: 'Résultat'),
                    ),
                  ),
                ],
              ),
              Align(
                alignment: Alignment.centerRight,
                child: TextButton.icon(
                  onPressed: () => load(resetPage: true),
                  icon: const Icon(Icons.filter_alt_outlined),
                  label: const Text('Appliquer les filtres'),
                ),
              ),
            ],
          ),
        ),
        Expanded(
          child: loading
              ? const Center(child: CircularProgressIndicator())
              : error != null
              ? ErrorView(message: error!, onRetry: load)
              : RefreshIndicator(
                  onRefresh: load,
                  child: entries.isEmpty
                      ? ListView(
                          padding: const EdgeInsets.all(16),
                          children: const [
                            EmptyStateCard(
                              message:
                                  'Aucune entrée d’audit pour ces filtres.',
                            ),
                          ],
                        )
                      : ListView.builder(
                          padding: const EdgeInsets.symmetric(horizontal: 12),
                          itemCount: entries.length,
                          itemBuilder: (_, index) {
                            final entry =
                                entries[index] as Map<String, dynamic>;
                            return Card(
                              child: ListTile(
                                title: Text(
                                  '${entry['action']} • ${entry['ressource']}',
                                ),
                                subtitle: Text(
                                  '${entry['auteur_email'] ?? 'Utilisateur inconnu'}\n'
                                  '${formatDisplayDateTime(entry['cree_le'])}'
                                  '${entry['id_ressource'] == null ? '' : '\nID : ${entry['id_ressource']}'}',
                                ),
                                isThreeLine: true,
                                trailing: StatusBadge(
                                  status: entry['resultat'].toString(),
                                ),
                                onTap: () => _showDetails(entry),
                              ),
                            );
                          },
                        ),
                ),
        ),
        if (totalPages > 1)
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 8),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                IconButton(
                  onPressed: page > 1
                      ? () {
                          setState(() => page--);
                          load();
                        }
                      : null,
                  icon: const Icon(Icons.chevron_left),
                ),
                Text('Page $page / $totalPages • $total entrées'),
                IconButton(
                  onPressed: page < totalPages
                      ? () {
                          setState(() => page++);
                          load();
                        }
                      : null,
                  icon: const Icon(Icons.chevron_right),
                ),
              ],
            ),
          ),
      ],
    );
  }
}
