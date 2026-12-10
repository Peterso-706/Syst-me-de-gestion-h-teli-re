import 'package:material_ui/material_ui.dart';

import '../../api_client.dart';
import '../../utils/formatters.dart';
import '../../widgets/common_widgets.dart';

class OperationsPage extends StatefulWidget {
  const OperationsPage({
    super.key,
    required this.api,
    required this.establishment,
  });

  final ApiClient api;
  final Map<String, dynamic> establishment;

  @override
  State<OperationsPage> createState() => _OperationsPageState();
}

class _OperationsPageState extends State<OperationsPage> {
  bool loading = true;
  String? error;
  List<dynamic> products = [];
  List<dynamic> orders = [];
  List<dynamic> stocks = [];
  List<dynamic> alerts = [];
  List<dynamic> employeesList = [];
  final List<String> loadWarnings = [];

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
      loadWarnings.clear();
    });
    try {
      final results = await Future.wait([
        _loadResource(
          'Menu',
          widget.api.restaurantProducts(estabId),
          <dynamic>[],
        ),
        _loadResource(
          'Commandes',
          widget.api.restaurantOrders(estabId),
          <dynamic>[],
        ),
        _loadResource('Stocks', widget.api.stockItems(estabId), <dynamic>[]),
        _loadResource(
          'Alertes stock',
          widget.api.stockAlerts(estabId),
          <dynamic>[],
        ),
        _loadResource('Personnel', widget.api.employees(estabId), <dynamic>[]),
      ]);
      products = results[0];
      orders = results[1];
      stocks = results[2];
      alerts = results[3];
      employeesList = results[4];
    } catch (e) {
      error = e.toString().replaceFirst('Exception: ', '');
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  Future<T> _loadResource<T>(
    String label,
    Future<T> request,
    T fallback,
  ) async {
    try {
      return await request;
    } catch (e) {
      loadWarnings.add(
        '$label : ${e.toString().replaceFirst('Exception: ', '')}',
      );
      return fallback;
    }
  }

  Future<void> _createOrder() async {
    final availableProducts = products
        .cast<Map<String, dynamic>>()
        .where((p) => p['disponible'] == true)
        .toList();
    if (availableProducts.isEmpty) {
      showErrorSnackBar(context, 'Aucun produit disponible au menu.');
      return;
    }
    final Map<String, int> cart = {};
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: const Text('Nouvelle commande'),
          content: SizedBox(
            width: double.maxFinite,
            child: ListView.builder(
              shrinkWrap: true,
              itemCount: availableProducts.length,
              itemBuilder: (_, i) {
                final p = availableProducts[i];
                final id = p['id'].toString();
                final qty = cart[id] ?? 0;
                return ListTile(
                  dense: true,
                  title: Text(p['nom'].toString()),
                  subtitle: Text(formatHtg(p['prix_htg'])),
                  trailing: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      IconButton(
                        icon: const Icon(Icons.remove_circle_outline),
                        onPressed: qty > 0
                            ? () => setDialogState(() => cart[id] = qty - 1)
                            : null,
                      ),
                      Text('$qty'),
                      IconButton(
                        icon: const Icon(Icons.add_circle_outline),
                        onPressed: () =>
                            setDialogState(() => cart[id] = qty + 1),
                      ),
                    ],
                  ),
                );
              },
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: const Text('Annuler'),
            ),
            FilledButton(
              onPressed: cart.values.any((q) => q > 0)
                  ? () => Navigator.pop(ctx, true)
                  : null,
              child: const Text('Commander'),
            ),
          ],
        ),
      ),
    );
    if (ok != true) return;
    final lines = cart.entries
        .where((e) => e.value > 0)
        .map((e) => {'id_produit': e.key, 'quantite': e.value})
        .toList();
    try {
      await widget.api.createRestaurantOrder(estabId, {'lignes': lines});
      if (mounted) showSuccessSnackBar(context, 'Commande créée.');
      await load();
    } catch (e) {
      if (mounted) showErrorSnackBar(context, e);
    }
  }

  Future<void> _editRestaurantProduct([Map<String, dynamic>? existing]) async {
    final name = TextEditingController(
      text: existing?['nom']?.toString() ?? '',
    );
    final category = TextEditingController(
      text: existing?['categorie']?.toString() ?? '',
    );
    final price = TextEditingController(
      text: existing?['prix_htg']?.toString() ?? '',
    );
    bool available = existing?['disponible'] != false;
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: Text(
            existing == null ? 'Ajouter au menu' : 'Modifier le produit',
          ),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: name,
                decoration: const InputDecoration(labelText: 'Nom *'),
              ),
              TextField(
                controller: category,
                decoration: const InputDecoration(labelText: 'Catégorie *'),
              ),
              TextField(
                controller: price,
                keyboardType: const TextInputType.numberWithOptions(
                  decimal: true,
                ),
                decoration: const InputDecoration(labelText: 'Prix HTG *'),
              ),
              SwitchListTile(
                contentPadding: EdgeInsets.zero,
                title: const Text('Disponible à la commande'),
                value: available,
                onChanged: (value) => setDialogState(() => available = value),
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
              child: const Text('Enregistrer'),
            ),
          ],
        ),
      ),
    );
    if (!mounted || ok != true) return;
    final parsedPrice = double.tryParse(price.text.trim());
    if (name.text.trim().length < 2 ||
        category.text.trim().length < 2 ||
        parsedPrice == null ||
        parsedPrice < 0) {
      showErrorSnackBar(context, 'Vérifiez le nom, la catégorie et le prix.');
      return;
    }
    final body = {
      'nom': name.text.trim(),
      'categorie': category.text.trim(),
      'prix_htg': parsedPrice,
      'disponible': available,
    };
    try {
      if (existing == null) {
        await widget.api.createRestaurantProduct(estabId, body);
      } else {
        await widget.api.updateRestaurantProduct(
          estabId,
          existing['id'].toString(),
          body,
        );
      }
      if (!mounted) return;
      showSuccessSnackBar(context, 'Produit du menu enregistré.');
      await load();
    } catch (e) {
      if (mounted) showErrorSnackBar(context, e);
    }
  }

  Future<void> _stockMovement(Map<String, dynamic> article) async {
    String type = 'ENTREE';
    final qtyCtrl = TextEditingController(text: '1');
    final motifCtrl = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: Text('Mouvement — ${article['nom']}'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              DropdownButtonFormField<String>(
                initialValue: type,
                decoration: const InputDecoration(labelText: 'Type'),
                items: const [
                  DropdownMenuItem(value: 'ENTREE', child: Text('Entrée')),
                  DropdownMenuItem(value: 'SORTIE', child: Text('Sortie')),
                  DropdownMenuItem(
                    value: 'AJUSTEMENT',
                    child: Text('Ajustement'),
                  ),
                ],
                onChanged: (v) => setDialogState(() => type = v ?? 'ENTREE'),
              ),
              const SizedBox(height: 8),
              TextField(
                controller: qtyCtrl,
                keyboardType: const TextInputType.numberWithOptions(
                  decimal: true,
                ),
                decoration: const InputDecoration(labelText: 'Quantité'),
              ),
              const SizedBox(height: 8),
              TextField(
                controller: motifCtrl,
                decoration: const InputDecoration(labelText: 'Motif *'),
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
              child: const Text('Valider'),
            ),
          ],
        ),
      ),
    );
    if (ok != true || motifCtrl.text.trim().isEmpty) return;
    try {
      await widget.api.createStockMovement(estabId, article['id'].toString(), {
        'type_mouvement': type,
        'quantite': double.tryParse(qtyCtrl.text.trim()) ?? 1,
        'motif': motifCtrl.text.trim(),
      });
      if (mounted) showSuccessSnackBar(context, 'Mouvement enregistré.');
      await load();
    } catch (e) {
      if (mounted) showErrorSnackBar(context, e);
    }
  }

  Future<void> _createStockItem() async {
    final name = TextEditingController();
    final category = TextEditingController();
    final unit = TextEditingController(text: 'unité');
    final quantity = TextEditingController(text: '0');
    final threshold = TextEditingController(text: '0');
    final cost = TextEditingController(text: '0');
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Nouvel article en stock'),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: name,
                decoration: const InputDecoration(labelText: 'Nom *'),
              ),
              TextField(
                controller: category,
                decoration: const InputDecoration(labelText: 'Catégorie *'),
              ),
              TextField(
                controller: unit,
                decoration: const InputDecoration(labelText: 'Unité *'),
              ),
              TextField(
                controller: quantity,
                keyboardType: const TextInputType.numberWithOptions(
                  decimal: true,
                ),
                decoration: const InputDecoration(
                  labelText: 'Quantité initiale',
                ),
              ),
              TextField(
                controller: threshold,
                keyboardType: const TextInputType.numberWithOptions(
                  decimal: true,
                ),
                decoration: const InputDecoration(labelText: 'Seuil d’alerte'),
              ),
              TextField(
                controller: cost,
                keyboardType: const TextInputType.numberWithOptions(
                  decimal: true,
                ),
                decoration: const InputDecoration(
                  labelText: 'Coût unitaire HTG',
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
            child: const Text('Créer'),
          ),
        ],
      ),
    );
    if (!mounted || ok != true) return;
    if (name.text.trim().length < 2 ||
        category.text.trim().length < 2 ||
        unit.text.trim().isEmpty) {
      showErrorSnackBar(
        context,
        'Indiquez un nom, une catégorie et une unité valides.',
      );
      return;
    }
    try {
      await widget.api.createStockItem(estabId, {
        'nom': name.text.trim(),
        'categorie': category.text.trim(),
        'unite': unit.text.trim(),
        'quantite_actuelle': double.tryParse(quantity.text.trim()) ?? 0,
        'seuil_alerte': double.tryParse(threshold.text.trim()) ?? 0,
        'cout_unitaire_htg': double.tryParse(cost.text.trim()) ?? 0,
      });
      if (!mounted) return;
      showSuccessSnackBar(context, 'Article de stock créé.');
      await load();
    } catch (e) {
      if (mounted) showErrorSnackBar(context, e);
    }
  }

  Future<void> _createEmployee() async {
    final nomCtrl = TextEditingController();
    final prenomCtrl = TextEditingController();
    final posteCtrl = TextEditingController();
    final deptCtrl = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Nouvel employé'),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: nomCtrl,
                decoration: const InputDecoration(labelText: 'Nom *'),
              ),
              const SizedBox(height: 8),
              TextField(
                controller: prenomCtrl,
                decoration: const InputDecoration(labelText: 'Prénom *'),
              ),
              const SizedBox(height: 8),
              TextField(
                controller: posteCtrl,
                decoration: const InputDecoration(labelText: 'Poste *'),
              ),
              const SizedBox(height: 8),
              TextField(
                controller: deptCtrl,
                decoration: const InputDecoration(labelText: 'Département *'),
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
            child: const Text('Créer'),
          ),
        ],
      ),
    );
    if (ok != true ||
        nomCtrl.text.trim().isEmpty ||
        prenomCtrl.text.trim().isEmpty) {
      return;
    }
    try {
      await widget.api.createEmployee(estabId, {
        'nom': nomCtrl.text.trim(),
        'prenom': prenomCtrl.text.trim(),
        'poste': posteCtrl.text.trim(),
        'departement': deptCtrl.text.trim(),
      });
      if (mounted) showSuccessSnackBar(context, 'Employé créé.');
      await load();
    } catch (e) {
      if (mounted) showErrorSnackBar(context, e);
    }
  }

  Future<void> _editEmployee(Map<String, dynamic> employee) async {
    final first = TextEditingController(
      text: employee['prenom']?.toString() ?? '',
    );
    final last = TextEditingController(text: employee['nom']?.toString() ?? '');
    final position = TextEditingController(
      text: employee['poste']?.toString() ?? '',
    );
    final department = TextEditingController(
      text: employee['departement']?.toString() ?? '',
    );
    final phone = TextEditingController(
      text: employee['telephone']?.toString() ?? '',
    );
    final email = TextEditingController(
      text: employee['email']?.toString() ?? '',
    );
    String status = employee['statut']?.toString() ?? 'ACTIF';
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: Text('Employé — ${employee['matricule'] ?? ''}'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                TextField(
                  controller: first,
                  decoration: const InputDecoration(labelText: 'Prénom'),
                ),
                TextField(
                  controller: last,
                  decoration: const InputDecoration(labelText: 'Nom'),
                ),
                TextField(
                  controller: position,
                  decoration: const InputDecoration(labelText: 'Poste'),
                ),
                TextField(
                  controller: department,
                  decoration: const InputDecoration(labelText: 'Département'),
                ),
                TextField(
                  controller: phone,
                  keyboardType: TextInputType.phone,
                  decoration: const InputDecoration(labelText: 'Téléphone'),
                ),
                TextField(
                  controller: email,
                  keyboardType: TextInputType.emailAddress,
                  decoration: const InputDecoration(labelText: 'Courriel'),
                ),
                DropdownButtonFormField<String>(
                  initialValue: status,
                  decoration: const InputDecoration(labelText: 'Statut'),
                  items: const [
                    DropdownMenuItem(value: 'ACTIF', child: Text('Actif')),
                    DropdownMenuItem(value: 'CONGE', child: Text('En congé')),
                    DropdownMenuItem(value: 'INACTIF', child: Text('Inactif')),
                  ],
                  onChanged: (value) =>
                      setDialogState(() => status = value ?? status),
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
    try {
      await widget.api.updateEmployee(estabId, employee['id'].toString(), {
        'prenom': first.text.trim(),
        'nom': last.text.trim(),
        'poste': position.text.trim(),
        'departement': department.text.trim(),
        'telephone': phone.text.trim().isEmpty ? null : phone.text.trim(),
        'email': email.text.trim().isEmpty ? null : email.text.trim(),
        'statut': status,
      });
      if (!mounted) return;
      showSuccessSnackBar(context, 'Fiche employé mise à jour.');
      await load();
    } catch (e) {
      if (mounted) showErrorSnackBar(context, e);
    }
  }

  @override
  Widget build(BuildContext context) {
    return DefaultTabController(
      length: 4,
      child: Column(
        children: [
          TabBar(
            isScrollable: true,
            tabs: [
              Tab(text: 'Menu (${products.length})'),
              Tab(text: 'Commandes (${orders.length})'),
              Tab(text: 'Stocks (${stocks.length})'),
              Tab(text: 'Personnel (${employeesList.length})'),
            ],
          ),
          if (loadWarnings.isNotEmpty)
            Container(
              width: double.infinity,
              margin: const EdgeInsets.fromLTRB(12, 8, 12, 0),
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: Theme.of(context).colorScheme.errorContainer,
                borderRadius: BorderRadius.circular(10),
              ),
              child: Text(
                'Certaines données sont inaccessibles : ${loadWarnings.join(' • ')}',
              ),
            ),
          Expanded(
            child: loading
                ? const Center(child: CircularProgressIndicator())
                : error != null
                ? ErrorView(message: error!, onRetry: load)
                : TabBarView(
                    children: [
                      Scaffold(
                        body: RefreshIndicator(
                          onRefresh: load,
                          child: products.isEmpty
                              ? ListView(
                                  padding: const EdgeInsets.all(16),
                                  children: const [
                                    EmptyStateCard(
                                      message: 'Aucun produit au menu.',
                                    ),
                                  ],
                                )
                              : ListView.builder(
                                  padding: const EdgeInsets.all(16),
                                  itemCount: products.length,
                                  itemBuilder: (_, i) {
                                    final product =
                                        products[i] as Map<String, dynamic>;
                                    return Card(
                                      child: ListTile(
                                        title: Text(product['nom'].toString()),
                                        subtitle: Text(
                                          '${product['categorie']} • ${formatHtg(product['prix_htg'])}',
                                        ),
                                        leading: Switch(
                                          value: product['disponible'] == true,
                                          onChanged: (available) async {
                                            try {
                                              await widget.api
                                                  .updateRestaurantProduct(
                                                    estabId,
                                                    product['id'].toString(),
                                                    {'disponible': available},
                                                  );
                                              await load();
                                            } catch (e) {
                                              if (context.mounted) {
                                                showErrorSnackBar(context, e);
                                              }
                                            }
                                          },
                                        ),
                                        trailing: IconButton(
                                          onPressed: () =>
                                              _editRestaurantProduct(product),
                                          icon: const Icon(Icons.edit_outlined),
                                        ),
                                      ),
                                    );
                                  },
                                ),
                        ),
                        floatingActionButton: FloatingActionButton(
                          heroTag: 'product_fab',
                          onPressed: () => _editRestaurantProduct(),
                          child: const Icon(Icons.add),
                        ),
                      ),
                      Scaffold(
                        body: RefreshIndicator(
                          onRefresh: load,
                          child: orders.isEmpty
                              ? ListView(
                                  padding: const EdgeInsets.all(16),
                                  children: const [
                                    EmptyStateCard(message: 'Aucune commande.'),
                                  ],
                                )
                              : ListView.builder(
                                  padding: const EdgeInsets.all(16),
                                  itemCount: orders.length,
                                  itemBuilder: (_, i) {
                                    final o = orders[i] as Map<String, dynamic>;
                                    return Card(
                                      child: ListTile(
                                        title: Text(
                                          '${o['numero']} — ${formatHtg(o['montant_total_htg'])}',
                                        ),
                                        subtitle: Text(
                                          formatDisplayDateTime(o['cree_le']),
                                        ),
                                        trailing: PopupMenuButton<String>(
                                          onSelected: (st) async {
                                            try {
                                              await widget.api
                                                  .updateRestaurantOrderStatus(
                                                    estabId,
                                                    o['id'].toString(),
                                                    st,
                                                  );
                                              await load();
                                            } catch (e) {
                                              if (context.mounted) {
                                                showErrorSnackBar(context, e);
                                              }
                                            }
                                          },
                                          itemBuilder: (_) => const [
                                            PopupMenuItem(
                                              value: 'OUVERTE',
                                              child: Text('Ouverte'),
                                            ),
                                            PopupMenuItem(
                                              value: 'EN_PREPARATION',
                                              child: Text('En préparation'),
                                            ),
                                            PopupMenuItem(
                                              value: 'SERVIE',
                                              child: Text('Servie'),
                                            ),
                                            PopupMenuItem(
                                              value: 'FACTUREE',
                                              child: Text('Facturée'),
                                            ),
                                            PopupMenuItem(
                                              value: 'ANNULEE',
                                              child: Text('Annulée'),
                                            ),
                                          ],
                                          child: StatusBadge(
                                            status: o['statut'].toString(),
                                          ),
                                        ),
                                      ),
                                    );
                                  },
                                ),
                        ),
                        floatingActionButton: FloatingActionButton(
                          heroTag: 'resto_fab',
                          onPressed: _createOrder,
                          child: const Icon(Icons.add),
                        ),
                      ),
                      Scaffold(
                        body: RefreshIndicator(
                          onRefresh: load,
                          child: stocks.isEmpty
                              ? ListView(
                                  padding: const EdgeInsets.all(16),
                                  children: const [
                                    EmptyStateCard(
                                      message: 'Aucun article en stock.',
                                    ),
                                  ],
                                )
                              : ListView(
                                  padding: const EdgeInsets.all(16),
                                  children: [
                                    if (alerts.isNotEmpty)
                                      Card(
                                        color: Theme.of(context)
                                            .colorScheme
                                            .errorContainer,
                                        child: Padding(
                                          padding: const EdgeInsets.all(12),
                                          child: Text(
                                            '${alerts.length} article(s) sous le seuil d\'alerte',
                                            style: const TextStyle(
                                              fontWeight: FontWeight.bold,
                                            ),
                                          ),
                                        ),
                                      ),
                                    ...stocks.map((raw) {
                                      final s = raw as Map<String, dynamic>;
                                      return Card(
                                        child: ListTile(
                                          title: Text(
                                            '${s['nom']} (${s['code']})',
                                          ),
                                          subtitle: Text(
                                            '${s['categorie']} • Qté : ${s['quantite_actuelle']} ${s['unite']} (Seuil : ${s['seuil_alerte']})',
                                          ),
                                          trailing: IconButton(
                                            icon: const Icon(Icons.swap_vert),
                                            onPressed: () => _stockMovement(s),
                                          ),
                                        ),
                                      );
                                    }),
                                  ],
                                ),
                        ),
                        floatingActionButton: FloatingActionButton(
                          heroTag: 'stock_fab',
                          onPressed: _createStockItem,
                          child: const Icon(Icons.add),
                        ),
                      ),
                      Scaffold(
                        body: RefreshIndicator(
                          onRefresh: load,
                          child: employeesList.isEmpty
                              ? ListView(
                                  padding: const EdgeInsets.all(16),
                                  children: const [
                                    EmptyStateCard(message: 'Aucun employé.'),
                                  ],
                                )
                              : ListView.builder(
                                  padding: const EdgeInsets.all(16),
                                  itemCount: employeesList.length,
                                  itemBuilder: (_, i) {
                                    final emp =
                                        employeesList[i]
                                            as Map<String, dynamic>;
                                    return Card(
                                      child: ListTile(
                                        title: Text(
                                          '${emp['prenom']} ${emp['nom']}',
                                        ),
                                        subtitle: Text(
                                          '${emp['poste']} • ${emp['departement']}',
                                        ),
                                        trailing: StatusBadge(
                                          status: emp['statut'].toString(),
                                        ),
                                        onTap: () => _editEmployee(emp),
                                      ),
                                    );
                                  },
                                ),
                        ),
                        floatingActionButton: FloatingActionButton(
                          heroTag: 'emp_fab',
                          onPressed: _createEmployee,
                          child: const Icon(Icons.person_add),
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
