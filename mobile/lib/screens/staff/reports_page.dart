import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../../api_client.dart';
import '../../utils/formatters.dart';
import '../../widgets/common_widgets.dart';

class ReportsPage extends StatefulWidget {
  const ReportsPage({
    super.key,
    required this.api,
    required this.establishment,
  });

  final ApiClient api;
  final Map<String, dynamic> establishment;

  @override
  State<ReportsPage> createState() => _ReportsPageState();
}

class _ReportsPageState extends State<ReportsPage> {
  late DateTime start = DateTime(DateTime.now().year, DateTime.now().month);
  late DateTime end = DateTime.now();
  bool loading = true;
  bool exporting = false;
  String? error;
  Map<String, dynamic> report = {};

  String get estabId => widget.establishment['id'].toString();

  String _date(DateTime value) =>
      '${value.year.toString().padLeft(4, '0')}-${value.month.toString().padLeft(2, '0')}-${value.day.toString().padLeft(2, '0')}';

  Future<void> load() async {
    setState(() {
      loading = true;
      error = null;
    });
    try {
      report = await widget.api.establishmentDashboard(
        estabId,
        dateDebut: _date(start),
        dateFin: _date(end),
      );
    } catch (e) {
      error = e.toString().replaceFirst('Exception: ', '');
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  Future<void> _selectDate({required bool isStart}) async {
    final chosen = await showDatePicker(
      context: context,
      initialDate: isStart ? start : end,
      firstDate: DateTime(2015),
      lastDate: DateTime(2100),
    );
    if (chosen == null) return;
    setState(() {
      if (isStart) {
        start = chosen;
        if (start.isAfter(end)) end = start;
      } else {
        end = chosen;
        if (end.isBefore(start)) start = end;
      }
    });
    await load();
  }

  Future<void> exportCsv() async {
    setState(() => exporting = true);
    try {
      final csv = await widget.api.exportEstablishmentReport(
        estabId,
        dateDebut: _date(start),
        dateFin: _date(end),
      );
      if (!mounted) return;
      await showDialog<void>(
        context: context,
        builder: (ctx) => AlertDialog(
          title: const Text('Rapport CSV prêt'),
          content: SizedBox(
            width: double.maxFinite,
            height: 300,
            child: SingleChildScrollView(child: SelectableText(csv)),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: const Text('Fermer'),
            ),
            OutlinedButton.icon(
              onPressed: () {
                Navigator.pop(ctx);
                _saveCsv(csv);
              },
              icon: const Icon(Icons.save_alt_outlined),
              label: const Text('Enregistrer le CSV'),
            ),
            FilledButton.icon(
              onPressed: () async {
                await Clipboard.setData(ClipboardData(text: csv));
                if (ctx.mounted) Navigator.pop(ctx);
                if (mounted) {
                  showSuccessSnackBar(
                    context,
                    'CSV copié dans le presse-papiers.',
                  );
                }
              },
              icon: const Icon(Icons.copy),
              label: const Text('Copier le CSV'),
            ),
          ],
        ),
      );
    } catch (e) {
      if (mounted) showErrorSnackBar(context, e);
    } finally {
      if (mounted) setState(() => exporting = false);
    }
  }

  Future<void> _saveCsv(String csv) async {
    try {
      final saved = await const MethodChannel('ht.hotel.sgh_mobile/csv_export')
          .invokeMethod<bool>('saveCsv', {
            'csv': csv,
            'fileName': 'rapport-hotel-${_date(start)}-${_date(end)}.csv',
          });
      if (saved == true && mounted) {
        showSuccessSnackBar(context, 'CSV enregistré.');
      }
    } catch (e) {
      if (mounted) showErrorSnackBar(context, e);
    }
  }

  Widget _metric(String label, String value, IconData icon) => Card(
    child: ListTile(
      leading: CircleAvatar(child: Icon(icon)),
      title: Text(value, style: const TextStyle(fontWeight: FontWeight.bold)),
      subtitle: Text(label),
    ),
  );

  @override
  Widget build(BuildContext context) {
    return RefreshIndicator(
      onRefresh: load,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Text(
            'Rapport — ${widget.establishment['nom'] ?? 'Établissement'}',
            style: Theme.of(context).textTheme.titleLarge
                ?.copyWith(fontWeight: FontWeight.bold),
          ),
          const SizedBox(height: 8),
          Card(
            child: Column(
              children: [
                ListTile(
                  leading: const Icon(Icons.calendar_today_outlined),
                  title: const Text('Date de début'),
                  subtitle: Text(formatDisplayDate(_date(start))),
                  trailing: const Icon(Icons.edit_calendar_outlined),
                  onTap: () => _selectDate(isStart: true),
                ),
                const Divider(height: 1),
                ListTile(
                  leading: const Icon(Icons.event_outlined),
                  title: const Text('Date de fin'),
                  subtitle: Text(formatDisplayDate(_date(end))),
                  trailing: const Icon(Icons.edit_calendar_outlined),
                  onTap: () => _selectDate(isStart: false),
                ),
              ],
            ),
          ),
          const SizedBox(height: 8),
          OutlinedButton.icon(
            onPressed: exporting ? null : exportCsv,
            icon: exporting
                ? const SizedBox(
                    width: 18,
                    height: 18,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : const Icon(Icons.download_outlined),
            label: Text(
              exporting ? 'Préparation…' : 'Exporter la période en CSV',
            ),
          ),
          const SizedBox(height: 12),
          if (loading)
            const Padding(
              padding: EdgeInsets.all(28),
              child: Center(child: CircularProgressIndicator()),
            )
          else if (error != null)
            ErrorView(message: error!, onRetry: load)
          else ...[
            _metric(
              'Taux d’occupation',
              '${report['taux_occupation_pourcent'] ?? 0}%',
              Icons.bed_outlined,
            ),
            _metric(
              'Chambres occupées',
              '${report['chambres_occupees'] ?? 0} / ${report['total_chambres'] ?? 0}',
              Icons.hotel_outlined,
            ),
            _metric(
              'Séjours actifs',
              '${report['sejours_actifs'] ?? 0}',
              Icons.key_outlined,
            ),
            _metric(
              'Montant facturé',
              formatHtg(report['total_facture_htg']),
              Icons.receipt_long_outlined,
            ),
            _metric(
              'Montant encaissé',
              formatHtg(report['total_encaisse_htg']),
              Icons.payments_outlined,
            ),
            _metric(
              'Dépenses',
              formatHtg(report['total_depenses_htg']),
              Icons.account_balance_wallet_outlined,
            ),
          ],
        ],
      ),
    );
  }
}
