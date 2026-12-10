import 'package:material_ui/material_ui.dart';

import '../../api_client.dart';
import '../../utils/formatters.dart';
import '../../widgets/common_widgets.dart';

class DashboardPage extends StatefulWidget {
  const DashboardPage({
    super.key,
    required this.api,
    required this.establishment,
    required this.visibleModuleIndexes,
    required this.onNavigateModule,
  });

  final ApiClient api;
  final Map<String, dynamic> establishment;
  final Set<int> visibleModuleIndexes;
  final void Function(int moduleIndex) onNavigateModule;

  @override
  State<DashboardPage> createState() => _DashboardPageState();
}

class _DashboardPageState extends State<DashboardPage> {
  bool loading = true;
  String? error;
  Map<String, dynamic>? dashboard;
  List<dynamic> arrivals = [];

  @override
  void initState() {
    super.initState();
    load();
  }

  Future<void> load() async {
    setState(() {
      loading = true;
      error = null;
    });
    final estabId = widget.establishment['id'].toString();
    try {
      final results = await Future.wait([
        widget.api
            .establishmentDashboard(estabId)
            .catchError((_) => <String, dynamic>{}),
        widget.api.expectedArrivals(estabId).catchError((_) => <dynamic>[]),
      ]);
      dashboard = results[0] as Map<String, dynamic>;
      arrivals = results[1] as List<dynamic>;
    } catch (e) {
      error = e.toString().replaceFirst('Exception: ', '');
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (loading) return const Center(child: CircularProgressIndicator());
    if (error != null) return ErrorView(message: error!, onRetry: load);

    final d = dashboard ?? {};
    return RefreshIndicator(
      onRefresh: load,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Text(
            widget.establishment['nom']?.toString() ?? 'Établissement',
            style: Theme.of(context).textTheme.titleLarge
                ?.copyWith(fontWeight: FontWeight.bold),
          ),
          if (d['date_debut'] != null && d['date_fin'] != null)
            Text(
              'Période : ${formatDisplayDate(d['date_debut'])} → ${formatDisplayDate(d['date_fin'])}',
              style: Theme.of(context).textTheme.bodySmall,
            ),
          const SizedBox(height: 12),
          GridView.count(
            crossAxisCount: 2,
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            childAspectRatio: 1.55,
            mainAxisSpacing: 8,
            crossAxisSpacing: 8,
            children: [
              KpiCard(
                label: 'Occupation',
                value: '${d['taux_occupation_pourcent'] ?? 0}%',
                subtitle:
                    '${d['chambres_occupees'] ?? 0} / ${d['total_chambres'] ?? 0} ch.',
                icon: Icons.bed_outlined,
              ),
              KpiCard(
                label: 'Séjours actifs',
                value: '${d['sejours_actifs'] ?? 0}',
                subtitle: 'Hors service : ${d['chambres_hors_service'] ?? 0}',
                icon: Icons.key_outlined,
                color: const Color(0xFF1D4ED8),
              ),
              KpiCard(
                label: 'Encaissé',
                value: formatHtg(d['total_encaisse_htg']),
                subtitle: 'Facturé : ${formatHtg(d['total_facture_htg'])}',
                icon: Icons.payments_outlined,
              ),
              KpiCard(
                label: 'Dépenses',
                value: formatHtg(d['total_depenses_htg']),
                subtitle: 'Alertes stock : ${d['alertes_stock'] ?? 0}',
                icon: Icons.receipt_long_outlined,
                color: const Color(0xFFB45309),
              ),
            ],
          ),
          const SizedBox(height: 16),
          Text(
            'Accès rapide',
            style: Theme.of(context).textTheme.titleMedium
                ?.copyWith(fontWeight: FontWeight.w600),
          ),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              if (widget.visibleModuleIndexes.contains(2))
                ActionChip(
                  avatar: const Icon(Icons.book_online, size: 18),
                  label: const Text('Réservations'),
                  onPressed: () => widget.onNavigateModule(2),
                ),
              if (widget.visibleModuleIndexes.contains(3))
                ActionChip(
                  avatar: const Icon(Icons.room_service, size: 18),
                  label: const Text('Réception'),
                  onPressed: () => widget.onNavigateModule(3),
                ),
              if (widget.visibleModuleIndexes.contains(4))
                ActionChip(
                  avatar: const Icon(Icons.meeting_room, size: 18),
                  label: const Text('Chambres'),
                  onPressed: () => widget.onNavigateModule(4),
                ),
              if (widget.visibleModuleIndexes.contains(6))
                ActionChip(
                  avatar: const Icon(Icons.people, size: 18),
                  label: const Text('Clients'),
                  onPressed: () => widget.onNavigateModule(6),
                ),
              if (widget.visibleModuleIndexes.contains(7))
                ActionChip(
                  avatar: const Icon(Icons.account_balance_wallet, size: 18),
                  label: const Text('Finances'),
                  onPressed: () => widget.onNavigateModule(7),
                ),
              if (widget.visibleModuleIndexes.contains(8))
                ActionChip(
                  avatar: const Icon(Icons.restaurant, size: 18),
                  label: const Text('Opérations'),
                  onPressed: () => widget.onNavigateModule(8),
                ),
              if (widget.visibleModuleIndexes.contains(9))
                ActionChip(
                  avatar: const Icon(Icons.bar_chart, size: 18),
                  label: const Text('Rapports'),
                  onPressed: () => widget.onNavigateModule(9),
                ),
              if (widget.visibleModuleIndexes.contains(1))
                ActionChip(
                  avatar: const Icon(Icons.hotel_outlined, size: 18),
                  label: const Text('Hôtel'),
                  onPressed: () => widget.onNavigateModule(1),
                ),
            ],
          ),
          const SizedBox(height: 16),
          Text(
            'Arrivées attendues aujourd\'hui (${arrivals.length})',
            style: Theme.of(context).textTheme.titleMedium
                ?.copyWith(fontWeight: FontWeight.w600),
          ),
          const SizedBox(height: 8),
          if (arrivals.isEmpty)
            const EmptyStateCard(
              message: 'Aucune arrivée attendue pour aujourd\'hui.',
              icon: Icons.event_available,
            )
          else
            ...arrivals.map((raw) {
              final r = raw as Map<String, dynamic>;
              return Card(
                child: ListTile(
                  title: Text(r['reference'].toString()),
                  subtitle: Text(
                    '${formatDisplayDate(r['date_arrivee'])} → ${formatDisplayDate(r['date_depart'])} • ${formatHtg(r['montant_total_htg'])}',
                  ),
                  trailing: StatusBadge(status: r['statut'].toString()),
                  onTap: () => widget.onNavigateModule(2),
                ),
              );
            }),
        ],
      ),
    );
  }
}
