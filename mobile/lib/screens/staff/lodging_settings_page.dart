import 'package:material_ui/material_ui.dart';

import '../../api_client.dart';
import '../../utils/formatters.dart';
import '../../widgets/common_widgets.dart';

class LodgingSettingsPage extends StatefulWidget {
  const LodgingSettingsPage({
    super.key,
    required this.api,
    required this.establishment,
  });

  final ApiClient api;
  final Map<String, dynamic> establishment;

  @override
  State<LodgingSettingsPage> createState() => _LodgingSettingsPageState();
}

class _LodgingSettingsPageState extends State<LodgingSettingsPage> {
  bool loading = true;
  String? error;
  List<dynamic> categories = [];
  List<dynamic> tariffs = [];
  List<dynamic> blocks = [];
  List<dynamic> rooms = [];
  List<dynamic> equipment = [];

  String get estabId => widget.establishment['id'].toString();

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
    try {
      final result = await Future.wait([
        widget.api.categories(estabId),
        widget.api.roomTariffs(estabId),
        widget.api.roomBlocks(estabId),
        widget.api.rooms(estabId),
        widget.api.roomEquipments(estabId),
      ]);
      categories = result[0];
      tariffs = result[1];
      blocks = result[2];
      rooms = result[3];
      equipment = result[4];
    } catch (e) {
      error = e.toString().replaceFirst('Exception: ', '');
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  Future<void> _categoryForm([Map<String, dynamic>? existing]) async {
    final name = TextEditingController(
      text: existing?['nom']?.toString() ?? '',
    );
    final description = TextEditingController(
      text: existing?['description']?.toString() ?? '',
    );
    final baseRate = TextEditingController(
      text: existing?['tarif_base_htg']?.toString() ?? '0',
    );
    final hourlyRate = TextEditingController(
      text: existing?['tarif_base_heure_htg']?.toString() ?? '',
    );
    final adults = TextEditingController(
      text: existing?['capacite_adultes']?.toString() ?? '2',
    );
    final children = TextEditingController(
      text: existing?['capacite_enfants']?.toString() ?? '0',
    );
    final capacity = TextEditingController(
      text: existing?['capacite_max']?.toString() ?? '2',
    );
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(
          existing == null ? 'Nouvelle catégorie' : 'Modifier la catégorie',
        ),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: name,
                decoration: const InputDecoration(labelText: 'Nom *'),
              ),
              TextField(
                controller: description,
                decoration: const InputDecoration(labelText: 'Description'),
              ),
              TextField(
                controller: baseRate,
                keyboardType: const TextInputType.numberWithOptions(
                  decimal: true,
                ),
                decoration: const InputDecoration(
                  labelText: 'Tarif de base (HTG) *',
                ),
              ),
              TextField(
                controller: hourlyRate,
                keyboardType: const TextInputType.numberWithOptions(
                  decimal: true,
                ),
                decoration: const InputDecoration(
                  labelText: 'Tarif de base par heure (HTG, facultatif)',
                ),
              ),
              TextField(
                controller: adults,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(
                  labelText: 'Capacité adultes',
                ),
              ),
              TextField(
                controller: children,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(
                  labelText: 'Capacité enfants',
                ),
              ),
              TextField(
                controller: capacity,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(
                  labelText: 'Capacité maximale',
                ),
              ),
            ],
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
    if (!mounted || ok != true) return;
    final body = <String, dynamic>{
      'nom': name.text.trim(),
      'description': description.text.trim().isEmpty
          ? null
          : description.text.trim(),
      'tarif_base_htg': double.tryParse(baseRate.text.trim()) ?? 0,
      'tarif_base_heure_htg': hourlyRate.text.trim().isEmpty
          ? null
          : double.tryParse(hourlyRate.text.trim()),
      'capacite_adultes': int.tryParse(adults.text.trim()) ?? 2,
      'capacite_enfants': int.tryParse(children.text.trim()) ?? 0,
      'capacite_max': int.tryParse(capacity.text.trim()) ?? 2,
      if (existing == null) 'publiee': true,
    };
    if (name.text.trim().length < 2) {
      showErrorSnackBar(context, 'Le nom doit contenir au moins 2 caractères.');
      return;
    }
    try {
      if (existing == null) {
        await widget.api.createCategory(estabId, body);
      } else {
        await widget.api.updateCategory(
          estabId,
          existing['id'].toString(),
          body,
        );
      }
      if (!mounted) return;
      showSuccessSnackBar(context, 'Catégorie enregistrée.');
      await load();
    } catch (e) {
      if (mounted) showErrorSnackBar(context, e);
    }
  }

  Future<void> _tariffForm([Map<String, dynamic>? existing]) async {
    if (categories.isEmpty) {
      showErrorSnackBar(
        context,
        'Créez une catégorie de chambre avant le tarif.',
      );
      return;
    }
    String categoryId =
        existing?['id_categorie']?.toString() ??
        categories.first['id'].toString();
    final name = TextEditingController(
      text: existing?['nom']?.toString() ?? '',
    );
    final start = TextEditingController(
      text: existing?['date_debut']?.toString() ?? '',
    );
    final end = TextEditingController(
      text: existing?['date_fin']?.toString() ?? '',
    );
    final rate = TextEditingController(
      text: existing?['prix_nuit_htg']?.toString() ?? '',
    );
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: Text(
            existing == null ? 'Nouveau tarif saisonnier' : 'Modifier le tarif',
          ),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                DropdownButtonFormField<String>(
                  initialValue: categoryId,
                  decoration: const InputDecoration(labelText: 'Catégorie'),
                  items: categories.map((raw) {
                    final item = raw as Map<String, dynamic>;
                    return DropdownMenuItem(
                      value: item['id'].toString(),
                      child: Text(item['nom'].toString()),
                    );
                  }).toList(),
                  onChanged: (value) =>
                      setDialogState(() => categoryId = value ?? categoryId),
                ),
                TextField(
                  controller: name,
                  decoration: const InputDecoration(
                    labelText: 'Nom du tarif *',
                  ),
                ),
                TextField(
                  controller: start,
                  decoration: const InputDecoration(
                    labelText: 'Date de début (AAAA-MM-JJ) *',
                  ),
                ),
                TextField(
                  controller: end,
                  decoration: const InputDecoration(
                    labelText: 'Date de fin (AAAA-MM-JJ) *',
                  ),
                ),
                TextField(
                  controller: rate,
                  keyboardType: const TextInputType.numberWithOptions(
                    decimal: true,
                  ),
                  decoration: const InputDecoration(
                    labelText: 'Prix par nuit (HTG) *',
                  ),
                ),
              ],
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
      ),
    );
    if (!mounted || ok != true) return;
    final startDate = DateTime.tryParse(start.text.trim());
    final endDate = DateTime.tryParse(end.text.trim());
    if (name.text.trim().length < 2 ||
        startDate == null ||
        endDate == null ||
        !endDate.isAfter(startDate) ||
        (double.tryParse(rate.text.trim()) ?? -1) < 0) {
      showErrorSnackBar(
        context,
        'Vérifiez le nom, les dates (fin après début) et le prix.',
      );
      return;
    }
    final body = <String, dynamic>{
      'nom': name.text.trim(),
      'date_debut': start.text.trim(),
      'date_fin': end.text.trim(),
      'prix_nuit_htg': double.parse(rate.text.trim()),
      if (existing == null) 'id_categorie': categoryId,
    };
    try {
      if (existing == null) {
        await widget.api.createRoomTariff(estabId, body);
      } else {
        await widget.api.updateRoomTariff(
          estabId,
          existing['id'].toString(),
          body,
        );
      }
      if (!mounted) return;
      showSuccessSnackBar(context, 'Tarif enregistré.');
      await load();
    } catch (e) {
      if (mounted) showErrorSnackBar(context, e);
    }
  }

  Future<void> _createBlock() async {
    if (rooms.isEmpty) {
      showErrorSnackBar(context, 'Aucune chambre à bloquer.');
      return;
    }
    String roomId = rooms.first['id'].toString();
    final start = TextEditingController();
    final end = TextEditingController();
    final reason = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: const Text('Bloquer une chambre'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                DropdownButtonFormField<String>(
                  initialValue: roomId,
                  decoration: const InputDecoration(labelText: 'Chambre'),
                  items: rooms.map((raw) {
                    final room = raw as Map<String, dynamic>;
                    return DropdownMenuItem(
                      value: room['id'].toString(),
                      child: Text('Ch. ${room['numero']}'),
                    );
                  }).toList(),
                  onChanged: (value) =>
                      setDialogState(() => roomId = value ?? roomId),
                ),
                TextField(
                  controller: start,
                  decoration: const InputDecoration(
                    labelText: 'Début (AAAA-MM-JJ)',
                  ),
                ),
                TextField(
                  controller: end,
                  decoration: const InputDecoration(
                    labelText: 'Fin (AAAA-MM-JJ)',
                  ),
                ),
                TextField(
                  controller: reason,
                  decoration: const InputDecoration(labelText: 'Motif *'),
                ),
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: const Text('Annuler'),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(ctx, true),
              child: const Text('Créer le blocage'),
            ),
          ],
        ),
      ),
    );
    if (!mounted || ok != true) return;
    final startDate = DateTime.tryParse(start.text.trim());
    final endDate = DateTime.tryParse(end.text.trim());
    if (startDate == null ||
        endDate == null ||
        !endDate.isAfter(startDate) ||
        reason.text.trim().length < 3) {
      showErrorSnackBar(
        context,
        'Vérifiez les dates et indiquez un motif de 3 caractères minimum.',
      );
      return;
    }
    try {
      await widget.api.createRoomBlock(estabId, {
        'id_chambre': roomId,
        'date_debut': start.text.trim(),
        'date_fin': end.text.trim(),
        'motif': reason.text.trim(),
      });
      if (!mounted) return;
      showSuccessSnackBar(context, 'Blocage créé.');
      await load();
    } catch (e) {
      if (mounted) showErrorSnackBar(context, e);
    }
  }

  Future<void> _createEquipment() async {
    final name = TextEditingController();
    final description = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Nouvel équipement'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: name,
              decoration: const InputDecoration(labelText: 'Nom *'),
            ),
            TextField(
              controller: description,
              decoration: const InputDecoration(labelText: 'Description'),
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
            child: const Text('Créer'),
          ),
        ],
      ),
    );
    if (ok != true || name.text.trim().length < 2) return;
    try {
      await widget.api.createRoomEquipment(estabId, {
        'nom': name.text.trim(),
        if (description.text.trim().isNotEmpty)
          'description': description.text.trim(),
        'publiable': true,
      });
      if (!mounted) return;
      showSuccessSnackBar(context, 'Équipement créé.');
      await load();
    } catch (e) {
      if (mounted) showErrorSnackBar(context, e);
    }
  }

  Future<void> _attachEquipment(Map<String, dynamic> item) async {
    if (rooms.isEmpty) return;
    String roomId = rooms.first['id'].toString();
    final selected = await showDialog<String>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: Text('Associer ${item['nom']} à une chambre'),
          content: DropdownButtonFormField<String>(
            initialValue: roomId,
            items: rooms.map((raw) {
              final room = raw as Map<String, dynamic>;
              return DropdownMenuItem(
                value: room['id'].toString(),
                child: Text('Ch. ${room['numero']}'),
              );
            }).toList(),
            onChanged: (value) =>
                setDialogState(() => roomId = value ?? roomId),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: const Text('Annuler'),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(ctx, roomId),
              child: const Text('Associer'),
            ),
          ],
        ),
      ),
    );
    if (selected == null) return;
    try {
      await widget.api.addRoomEquipment(
        estabId,
        selected,
        item['id'].toString(),
      );
      if (mounted) {
        showSuccessSnackBar(context, 'Équipement associé à la chambre.');
      }
    } catch (e) {
      if (mounted) showErrorSnackBar(context, e);
    }
  }

  Widget _empty(String message) => ListView(
    padding: const EdgeInsets.all(16),
    children: [EmptyStateCard(message: message)],
  );

  @override
  Widget build(BuildContext context) {
    if (loading) return const Center(child: CircularProgressIndicator());
    if (error != null) return ErrorView(message: error!, onRetry: load);
    return DefaultTabController(
      length: 4,
      child: Column(
        children: [
          const TabBar(
            isScrollable: true,
            tabs: [
              Tab(text: 'Catégories'),
              Tab(text: 'Tarifs'),
              Tab(text: 'Blocages'),
              Tab(text: 'Équipements'),
            ],
          ),
          Expanded(
            child: TabBarView(
              children: [
                Scaffold(
                  body: RefreshIndicator(
                    onRefresh: load,
                    child: categories.isEmpty
                        ? _empty('Aucune catégorie de chambre.')
                        : ListView(
                            padding: const EdgeInsets.all(16),
                            children: categories.map((raw) {
                              final item = raw as Map<String, dynamic>;
                              return Card(
                                child: ListTile(
                                  title: Text(item['nom'].toString()),
                                  subtitle: Text(
                                    '${formatHtg(item['tarif_base_htg'])} • Capacité ${item['capacite_max']}',
                                  ),
                                  trailing: IconButton(
                                    onPressed: () => _categoryForm(item),
                                    icon: const Icon(Icons.edit_outlined),
                                  ),
                                ),
                              );
                            }).toList(),
                          ),
                  ),
                  floatingActionButton: FloatingActionButton(
                    heroTag: 'category_fab',
                    onPressed: () => _categoryForm(),
                    child: const Icon(Icons.add),
                  ),
                ),
                Scaffold(
                  body: RefreshIndicator(
                    onRefresh: load,
                    child: tariffs.isEmpty
                        ? _empty('Aucun tarif saisonnier.')
                        : ListView(
                            padding: const EdgeInsets.all(16),
                            children: tariffs.map((raw) {
                              final item = raw as Map<String, dynamic>;
                              final category = categories
                                  .where((c) => c['id'] == item['id_categorie'])
                                  .firstOrNull;
                              return Card(
                                child: ListTile(
                                  title: Text(item['nom'].toString()),
                                  subtitle: Text(
                                    '${category?['nom'] ?? 'Catégorie'} • ${item['date_debut']} → ${item['date_fin']} • ${formatHtg(item['prix_nuit_htg'])}/nuit',
                                  ),
                                  trailing: IconButton(
                                    onPressed: () => _tariffForm(item),
                                    icon: const Icon(Icons.edit_outlined),
                                  ),
                                ),
                              );
                            }).toList(),
                          ),
                  ),
                  floatingActionButton: FloatingActionButton(
                    heroTag: 'tariff_fab',
                    onPressed: () => _tariffForm(),
                    child: const Icon(Icons.add),
                  ),
                ),
                Scaffold(
                  body: RefreshIndicator(
                    onRefresh: load,
                    child: blocks.isEmpty
                        ? _empty('Aucun blocage de chambre.')
                        : ListView(
                            padding: const EdgeInsets.all(16),
                            children: blocks.map((raw) {
                              final item = raw as Map<String, dynamic>;
                              final room = rooms
                                  .where((r) => r['id'] == item['id_chambre'])
                                  .firstOrNull;
                              return Card(
                                child: ListTile(
                                  title: Text(
                                    'Ch. ${room?['numero'] ?? item['id_chambre']} — ${item['motif']}',
                                  ),
                                  subtitle: Text(
                                    '${item['date_debut']} → ${item['date_fin']}',
                                  ),
                                  trailing: StatusBadge(
                                    status: item['actif'] == true
                                        ? 'ACTIF'
                                        : 'INACTIF',
                                  ),
                                ),
                              );
                            }).toList(),
                          ),
                  ),
                  floatingActionButton: FloatingActionButton(
                    heroTag: 'block_fab',
                    onPressed: _createBlock,
                    child: const Icon(Icons.block_outlined),
                  ),
                ),
                Scaffold(
                  body: RefreshIndicator(
                    onRefresh: load,
                    child: equipment.isEmpty
                        ? _empty('Aucun équipement défini.')
                        : ListView(
                            padding: const EdgeInsets.all(16),
                            children: equipment.map((raw) {
                              final item = raw as Map<String, dynamic>;
                              return Card(
                                child: ListTile(
                                  title: Text(item['nom'].toString()),
                                  subtitle: Text(
                                    item['description']?.toString() ?? '',
                                  ),
                                  trailing: IconButton(
                                    onPressed: () => _attachEquipment(item),
                                    icon: const Icon(Icons.add_link),
                                    tooltip: 'Associer à une chambre',
                                  ),
                                ),
                              );
                            }).toList(),
                          ),
                  ),
                  floatingActionButton: FloatingActionButton(
                    heroTag: 'equipment_fab',
                    onPressed: _createEquipment,
                    child: const Icon(Icons.add),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
