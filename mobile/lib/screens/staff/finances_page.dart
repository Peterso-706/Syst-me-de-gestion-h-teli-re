import 'package:material_ui/material_ui.dart';

import '../../api_client.dart';
import '../../utils/formatters.dart';
import '../../widgets/common_widgets.dart';

class FinancesPage extends StatefulWidget {
  const FinancesPage({
    super.key,
    required this.api,
    required this.establishment,
  });

  final ApiClient api;
  final Map<String, dynamic> establishment;

  @override
  State<FinancesPage> createState() => _FinancesPageState();
}

class _FinancesPageState extends State<FinancesPage> {
  bool loading = true;
  String? error;
  List<dynamic> invoicesList = [];
  List<dynamic> paymentsList = [];
  List<dynamic> cashRegistersList = [];
  List<dynamic> expensesList = [];
  List<dynamic> taxesList = [];
  List<dynamic> closuresList = [];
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
        _loadResource('Factures', widget.api.invoices(estabId), <dynamic>[]),
        _loadResource('Paiements', widget.api.payments(estabId), <dynamic>[]),
        _loadResource(
          'Caisses',
          widget.api.cashRegisters(estabId),
          <dynamic>[],
        ),
        _loadResource('Dépenses', widget.api.expenses(estabId), <dynamic>[]),
        _loadResource('Taxes', widget.api.taxes(estabId), <dynamic>[]),
        _loadResource('Clôtures', widget.api.closures(estabId), <dynamic>[]),
      ]);
      invoicesList = results[0];
      paymentsList = results[1];
      cashRegistersList = results[2];
      expensesList = results[3];
      taxesList = results[4];
      closuresList = results[5];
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

  Future<void> _showInvoiceDetail(Map<String, dynamic> invoice) async {
    try {
      final detail = await widget.api.invoiceDetail(
        estabId,
        invoice['id'].toString(),
      );
      if (!mounted) return;
      final inv = detail['facture'] as Map<String, dynamic>;
      final lines = inv['lignes'] as List<dynamic>? ?? [];
      final remaining =
          double.tryParse(detail['solde_restant_htg']?.toString() ?? '0') ?? 0;
      final total =
          double.tryParse(inv['montant_total_htg']?.toString() ?? '0') ?? 0;
      final credited =
          double.tryParse(
            detail['total_notes_credit_htg']?.toString() ?? '0',
          ) ??
          0;
      final creditLimit = total - credited;

      await showModalBottomSheet<void>(
        context: context,
        isScrollControlled: true,
        builder: (ctx) => Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    inv['numero'].toString(),
                    style: Theme.of(context).textTheme.titleLarge,
                  ),
                  StatusBadge(status: inv['statut'].toString()),
                ],
              ),
              const SizedBox(height: 8),
              Text('Total : ${formatHtg(inv['montant_total_htg'])}'),
              Text('Payé : ${formatHtg(detail['total_paye_confirme_htg'])}'),
              Text('Avoirs : ${formatHtg(detail['total_notes_credit_htg'])}'),
              Text(
                'Solde restant : ${formatHtg(remaining)}',
                style: const TextStyle(fontWeight: FontWeight.bold),
              ),
              const Divider(),
              ...lines.map((raw) {
                final l = raw as Map<String, dynamic>;
                return ListTile(
                  dense: true,
                  title: Text(l['description'].toString()),
                  subtitle: Text(
                    '${l['quantite']} × ${formatHtg(l['prix_unitaire_htg'])}',
                  ),
                  trailing: Text(formatHtg(l['montant_total_htg'])),
                );
              }),
              const SizedBox(height: 12),
              Row(
                children: [
                  if (remaining > 0)
                    Expanded(
                      child: FilledButton.icon(
                        onPressed: () {
                          Navigator.pop(ctx);
                          _encaisserPaiement(inv['id'].toString(), remaining);
                        },
                        icon: const Icon(Icons.payments),
                        label: const Text('Encaisser'),
                      ),
                    ),
                  if (creditLimit > 0) ...[
                    if (remaining > 0) const SizedBox(width: 8),
                    Expanded(
                      child: OutlinedButton.icon(
                        onPressed: () {
                          Navigator.pop(ctx);
                          _createCreditNote(inv['id'].toString(), creditLimit);
                        },
                        icon: const Icon(Icons.receipt_long_outlined),
                        label: const Text('Avoir'),
                      ),
                    ),
                  ],
                ],
              ),
            ],
          ),
        ),
      );
    } catch (e) {
      if (mounted) showErrorSnackBar(context, e);
    }
  }

  Future<void> _encaisserPaiement(
    String invoiceId,
    double defaultAmount,
  ) async {
    final amountCtrl = TextEditingController(
      text: defaultAmount.toStringAsFixed(2),
    );
    String method = 'ESPECES';
    final openCaisse = cashRegistersList
        .cast<Map<String, dynamic>>()
        .where((c) => c['statut'] == 'OUVERTE')
        .toList();
    String? caisseId = openCaisse.isNotEmpty
        ? openCaisse.first['id'].toString()
        : null;

    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: const Text('Encaisser un paiement'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: amountCtrl,
                keyboardType: const TextInputType.numberWithOptions(
                  decimal: true,
                ),
                decoration: const InputDecoration(labelText: 'Montant (HTG)'),
              ),
              const SizedBox(height: 10),
              DropdownButtonFormField<String>(
                initialValue: method,
                decoration: const InputDecoration(
                  labelText: 'Moyen de paiement',
                ),
                items: const [
                  DropdownMenuItem(value: 'ESPECES', child: Text('Espèces')),
                  DropdownMenuItem(value: 'CARTE', child: Text('Carte')),
                  DropdownMenuItem(
                    value: 'MOBILE_MONEY',
                    child: Text('Mobile Money'),
                  ),
                  DropdownMenuItem(value: 'VIREMENT', child: Text('Virement')),
                  DropdownMenuItem(value: 'CHEQUE', child: Text('Chèque')),
                ],
                onChanged: (v) => setDialogState(() => method = v ?? 'ESPECES'),
              ),
              if (openCaisse.isNotEmpty) ...[
                const SizedBox(height: 10),
                DropdownButtonFormField<String?>(
                  initialValue: caisseId,
                  decoration: const InputDecoration(labelText: 'Caisse'),
                  items: [
                    const DropdownMenuItem(
                      value: null,
                      child: Text('Aucune caisse'),
                    ),
                    ...openCaisse.map(
                      (c) => DropdownMenuItem(
                        value: c['id'].toString(),
                        child: Text(c['nom'].toString()),
                      ),
                    ),
                  ],
                  onChanged: (v) => setDialogState(() => caisseId = v),
                ),
              ],
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx, false),
              child: const Text('Annuler'),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(ctx, true),
              child: const Text('Confirmer'),
            ),
          ],
        ),
      ),
    );
    if (ok != true) return;
    try {
      await widget.api.createPayment(estabId, {
        'id_facture': invoiceId,
        'id_caisse': ?caisseId,
        'moyen': method,
        'montant_htg': double.tryParse(amountCtrl.text.trim()) ?? defaultAmount,
        'statut': 'CONFIRME',
      });
      if (mounted) showSuccessSnackBar(context, 'Paiement enregistré.');
      await load();
    } catch (e) {
      if (mounted) showErrorSnackBar(context, e);
    }
  }

  Future<void> _createInvoice() async {
    try {
      final response = await widget.api.clients(estabId, taille: 100);
      if (!mounted) return;
      final clients = response['elements'] as List<dynamic>? ?? [];
      if (clients.isEmpty) {
        showErrorSnackBar(
          context,
          'Créez d’abord un client pour émettre une facture.',
        );
        return;
      }
      String clientId = clients.first['id'].toString();
      final description = TextEditingController(text: 'Hébergement');
      final amount = TextEditingController();
      final ok = await showDialog<bool>(
        context: context,
        builder: (ctx) => StatefulBuilder(
          builder: (ctx, setDialogState) => AlertDialog(
            title: const Text('Émettre une facture'),
            content: SingleChildScrollView(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  DropdownButtonFormField<String>(
                    initialValue: clientId,
                    decoration: const InputDecoration(labelText: 'Client'),
                    items: clients.map((raw) {
                      final client = raw as Map<String, dynamic>;
                      return DropdownMenuItem(
                        value: client['id'].toString(),
                        child: Text('${client['prenom']} ${client['nom']}'),
                      );
                    }).toList(),
                    onChanged: (value) =>
                        setDialogState(() => clientId = value ?? clientId),
                  ),
                  const SizedBox(height: 8),
                  TextField(
                    controller: description,
                    decoration: const InputDecoration(labelText: 'Description'),
                  ),
                  const SizedBox(height: 8),
                  TextField(
                    controller: amount,
                    keyboardType: const TextInputType.numberWithOptions(
                      decimal: true,
                    ),
                    decoration: const InputDecoration(labelText: 'Montant HTG'),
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
                child: const Text('Émettre'),
              ),
            ],
          ),
        ),
      );
      if (!mounted || ok != true) return;
      final parsedAmount = double.tryParse(amount.text.trim());
      if (description.text.trim().isEmpty ||
          parsedAmount == null ||
          parsedAmount <= 0) {
        showErrorSnackBar(
          context,
          'Indiquez une description et un montant supérieur à zéro.',
        );
        return;
      }
      await widget.api.createInvoice(estabId, {
        'id_client': clientId,
        'lignes': [
          {
            'description': description.text.trim(),
            'quantite': '1.00',
            'prix_unitaire_htg': parsedAmount,
          },
        ],
      });
      if (!mounted) return;
      showSuccessSnackBar(context, 'Facture émise.');
      await load();
    } catch (e) {
      if (mounted) showErrorSnackBar(context, e);
    }
  }

  Future<void> _createCreditNote(String invoiceId, double maxAmount) async {
    final amount = TextEditingController(text: maxAmount.toStringAsFixed(2));
    final reason = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Émettre une note de crédit'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: amount,
              keyboardType: const TextInputType.numberWithOptions(
                decimal: true,
              ),
              decoration: const InputDecoration(labelText: 'Montant HTG'),
            ),
            const SizedBox(height: 8),
            TextField(
              controller: reason,
              decoration: const InputDecoration(labelText: 'Motif'),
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
            child: const Text('Confirmer'),
          ),
        ],
      ),
    );
    if (!mounted || ok != true) return;
    final parsed = double.tryParse(amount.text.trim());
    if (parsed == null || parsed <= 0 || reason.text.trim().length < 3) {
      showErrorSnackBar(context, 'Montant invalide ou motif trop court.');
      return;
    }
    try {
      await widget.api.createCreditNote(estabId, invoiceId, {
        'montant_htg': parsed,
        'motif': reason.text.trim(),
      });
      if (!mounted) return;
      showSuccessSnackBar(context, 'Note de crédit émise.');
      await load();
    } catch (e) {
      if (mounted) showErrorSnackBar(context, e);
    }
  }

  Future<void> _refundPayment(Map<String, dynamic> payment) async {
    final amount = TextEditingController(
      text: payment['montant_htg'].toString(),
    );
    final reason = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Rembourser le paiement'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: amount,
              keyboardType: const TextInputType.numberWithOptions(
                decimal: true,
              ),
              decoration: const InputDecoration(labelText: 'Montant HTG'),
            ),
            const SizedBox(height: 8),
            TextField(
              controller: reason,
              decoration: const InputDecoration(labelText: 'Motif'),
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
            child: const Text('Rembourser'),
          ),
        ],
      ),
    );
    if (!mounted || ok != true) return;
    final parsed = double.tryParse(amount.text.trim());
    if (parsed == null || parsed <= 0 || reason.text.trim().length < 3) {
      showErrorSnackBar(context, 'Montant invalide ou motif trop court.');
      return;
    }
    try {
      await widget.api.createRefund(
        estabId,
        {
          'id_paiement_origine': payment['id'],
          'montant_htg': parsed,
          'motif': reason.text.trim(),
        },
        idempotencyKey:
            'RMB-${payment['id']}-${DateTime.now().microsecondsSinceEpoch}',
      );
      if (!mounted) return;
      showSuccessSnackBar(context, 'Remboursement enregistré.');
      await load();
    } catch (e) {
      if (mounted) showErrorSnackBar(context, e);
    }
  }

  Future<void> _showPaymentReceipt(Map<String, dynamic> payment) async {
    try {
      final receipt = await widget.api.paymentReceipt(
        estabId,
        payment['id'].toString(),
      );
      if (!mounted) return;
      await showDialog<void>(
        context: context,
        builder: (ctx) => AlertDialog(
          title: Text('Reçu ${receipt['numero_recu'] ?? ''}'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Établissement : ${receipt['etablissement_nom'] ?? ''}'),
              Text('Facture : ${receipt['numero_facture'] ?? ''}'),
              Text('Paiement : ${receipt['reference_paiement'] ?? ''}'),
              Text('Montant : ${formatHtg(receipt['montant_htg'])}'),
              Text(
                'Moyen : ${statusLabel(receipt['moyen']?.toString() ?? '')}',
              ),
              Text('Date : ${formatDisplayDateTime(receipt['date_paiement'])}'),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: const Text('Fermer'),
            ),
          ],
        ),
      );
    } catch (e) {
      if (mounted) showErrorSnackBar(context, e);
    }
  }

  Future<void> _createCashRegister() async {
    final name = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Créer une caisse'),
        content: TextField(
          controller: name,
          decoration: const InputDecoration(labelText: 'Nom de la caisse'),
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
    if (name.text.trim().length < 2) {
      showErrorSnackBar(context, 'Le nom doit contenir au moins 2 caractères.');
      return;
    }
    try {
      await widget.api.createCashRegister(estabId, {'nom': name.text.trim()});
      if (!mounted) return;
      showSuccessSnackBar(context, 'Caisse créée.');
      await load();
    } catch (e) {
      if (mounted) showErrorSnackBar(context, e);
    }
  }

  Future<void> _createCashMovement(Map<String, dynamic> cashRegister) async {
    String type = 'DECAISSEMENT';
    String direction = 'SORTIE';
    final amount = TextEditingController();
    final reason = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: Text('Mouvement — ${cashRegister['nom']}'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                DropdownButtonFormField<String>(
                  initialValue: type,
                  decoration: const InputDecoration(labelText: 'Type'),
                  items: const [
                    DropdownMenuItem(
                      value: 'ENCAISSEMENT',
                      child: Text('Encaissement'),
                    ),
                    DropdownMenuItem(
                      value: 'DECAISSEMENT',
                      child: Text('Décaissement'),
                    ),
                    DropdownMenuItem(
                      value: 'CORRECTION',
                      child: Text('Correction'),
                    ),
                  ],
                  onChanged: (value) =>
                      setDialogState(() => type = value ?? type),
                ),
                DropdownButtonFormField<String>(
                  initialValue: direction,
                  decoration: const InputDecoration(labelText: 'Sens'),
                  items: const [
                    DropdownMenuItem(value: 'ENTREE', child: Text('Entrée')),
                    DropdownMenuItem(value: 'SORTIE', child: Text('Sortie')),
                  ],
                  onChanged: (value) =>
                      setDialogState(() => direction = value ?? direction),
                ),
                TextField(
                  controller: amount,
                  keyboardType: const TextInputType.numberWithOptions(
                    decimal: true,
                  ),
                  decoration: const InputDecoration(labelText: 'Montant HTG'),
                ),
                TextField(
                  controller: reason,
                  decoration: const InputDecoration(labelText: 'Motif'),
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
    final parsed = double.tryParse(amount.text.trim());
    if (parsed == null || parsed <= 0 || reason.text.trim().length < 3) {
      showErrorSnackBar(context, 'Montant invalide ou motif trop court.');
      return;
    }
    try {
      await widget.api.createCashMovement(
        estabId,
        cashRegister['id'].toString(),
        {
          'type_mouvement': type,
          'sens': direction,
          'montant_htg': parsed,
          'motif': reason.text.trim(),
        },
      );
      if (!mounted) return;
      showSuccessSnackBar(context, 'Mouvement de caisse enregistré.');
      await load();
    } catch (e) {
      if (mounted) showErrorSnackBar(context, e);
    }
  }

  Future<void> _showCashMovements(Map<String, dynamic> cashRegister) async {
    try {
      final movements = await widget.api.cashMovements(
        estabId,
        cashRegister['id'].toString(),
      );
      if (!mounted) return;
      await showModalBottomSheet<void>(
        context: context,
        isScrollControlled: true,
        builder: (ctx) => SafeArea(
          child: SizedBox(
            height: MediaQuery.of(ctx).size.height * 0.65,
            child: ListView(
              padding: const EdgeInsets.all(16),
              children: [
                Text(
                  'Mouvements — ${cashRegister['nom']}',
                  style: Theme.of(ctx).textTheme.titleLarge,
                ),
                if (movements.isEmpty)
                  const EmptyStateCard(message: 'Aucun mouvement enregistré.')
                else
                  ...movements.map((raw) {
                    final movement = raw as Map<String, dynamic>;
                    return ListTile(
                      title: Text(
                        '${movement['type_mouvement']} • ${formatHtg(movement['montant_htg'])}',
                      ),
                      subtitle: Text(
                        '${movement['sens']} — ${movement['motif']}',
                      ),
                    );
                  }),
              ],
            ),
          ),
        ),
      );
    } catch (e) {
      if (mounted) showErrorSnackBar(context, e);
    }
  }

  Future<void> _createTax([Map<String, dynamic>? existing]) async {
    final name = TextEditingController(
      text: existing?['nom']?.toString() ?? '',
    );
    final rate = TextEditingController(
      text: existing?['taux']?.toString() ?? '0.1000',
    );
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(
          existing == null ? 'Configurer une taxe' : 'Modifier la taxe',
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: name,
              decoration: const InputDecoration(labelText: 'Nom'),
            ),
            TextField(
              controller: rate,
              keyboardType: const TextInputType.numberWithOptions(
                decimal: true,
              ),
              decoration: const InputDecoration(
                labelText: 'Taux décimal (0 à 1)',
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
            child: const Text('Enregistrer'),
          ),
        ],
      ),
    );
    if (!mounted || ok != true) return;
    final parsed = double.tryParse(rate.text.trim());
    if (name.text.trim().length < 2 ||
        parsed == null ||
        parsed < 0 ||
        parsed > 1) {
      showErrorSnackBar(
        context,
        'Nom ou taux invalide (taux attendu entre 0 et 1).',
      );
      return;
    }
    try {
      if (existing == null) {
        await widget.api.createTax(estabId, {
          'nom': name.text.trim(),
          'taux': parsed,
        });
      } else {
        await widget.api.updateTax(estabId, existing['id'].toString(), {
          'nom': name.text.trim(),
          'taux': parsed,
        });
      }
      if (!mounted) return;
      showSuccessSnackBar(context, 'Configuration fiscale enregistrée.');
      await load();
    } catch (e) {
      if (mounted) showErrorSnackBar(context, e);
    }
  }

  Future<void> _validateClosure(Map<String, dynamic> closure) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Valider la clôture'),
        content: Text(
          'Confirmer la clôture et l’écart de ${formatHtg(closure['ecart_htg'])} ?',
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
    );
    if (!mounted || ok != true) return;
    try {
      await widget.api.validateClosure(estabId, closure['id'].toString());
      if (!mounted) return;
      showSuccessSnackBar(context, 'Clôture validée.');
      await load();
    } catch (e) {
      if (mounted) showErrorSnackBar(context, e);
    }
  }

  Future<void> _openCashRegister(Map<String, dynamic> caisse) async {
    final soldeCtrl = TextEditingController(text: '0.00');
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('Ouvrir ${caisse['nom']}'),
        content: TextField(
          controller: soldeCtrl,
          keyboardType: const TextInputType.numberWithOptions(decimal: true),
          decoration: const InputDecoration(
            labelText: 'Solde d\'ouverture (HTG)',
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Annuler'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('Ouvrir'),
          ),
        ],
      ),
    );
    if (ok != true) return;
    try {
      await widget.api.openCashRegister(estabId, caisse['id'].toString(), {
        'solde_ouverture_htg': double.tryParse(soldeCtrl.text.trim()) ?? 0,
      });
      if (mounted) showSuccessSnackBar(context, 'Caisse ouverte.');
      await load();
    } catch (e) {
      if (mounted) showErrorSnackBar(context, e);
    }
  }

  Future<void> _closeCashRegister(Map<String, dynamic> caisse) async {
    final countedCtrl = TextEditingController(
      text: caisse['solde_theorique_htg'].toString(),
    );
    final commentCtrl = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('Clôturer ${caisse['nom']}'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              'Solde théorique : ${formatHtg(caisse['solde_theorique_htg'])}',
            ),
            const SizedBox(height: 8),
            TextField(
              controller: countedCtrl,
              keyboardType: const TextInputType.numberWithOptions(
                decimal: true,
              ),
              decoration: const InputDecoration(
                labelText: 'Montant compté (HTG)',
              ),
            ),
            const SizedBox(height: 8),
            TextField(
              controller: commentCtrl,
              decoration: const InputDecoration(
                labelText: 'Commentaire écart (optionnel)',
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
            child: const Text('Clôturer'),
          ),
        ],
      ),
    );
    if (ok != true) return;
    try {
      await widget.api.closeCashRegister(estabId, caisse['id'].toString(), {
        'montant_compte_htg': double.tryParse(countedCtrl.text.trim()) ?? 0,
        if (commentCtrl.text.trim().isNotEmpty)
          'commentaire_ecart': commentCtrl.text.trim(),
      });
      if (mounted) showSuccessSnackBar(context, 'Caisse clôturée.');
      await load();
    } catch (e) {
      if (mounted) showErrorSnackBar(context, e);
    }
  }

  Future<void> _createExpense() async {
    final catCtrl = TextEditingController();
    final amountCtrl = TextEditingController();
    final motifCtrl = TextEditingController();
    final supplierCtrl = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Nouvelle dépense'),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: catCtrl,
                decoration: const InputDecoration(labelText: 'Catégorie *'),
              ),
              const SizedBox(height: 8),
              TextField(
                controller: amountCtrl,
                keyboardType: const TextInputType.numberWithOptions(
                  decimal: true,
                ),
                decoration: const InputDecoration(labelText: 'Montant (HTG) *'),
              ),
              const SizedBox(height: 8),
              TextField(
                controller: motifCtrl,
                decoration: const InputDecoration(labelText: 'Motif *'),
              ),
              const SizedBox(height: 8),
              TextField(
                controller: supplierCtrl,
                decoration: const InputDecoration(labelText: 'Fournisseur'),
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
    if (ok != true ||
        catCtrl.text.trim().isEmpty ||
        motifCtrl.text.trim().isEmpty) {
      return;
    }
    try {
      await widget.api.createExpense(estabId, {
        'categorie': catCtrl.text.trim(),
        'montant_htg': double.tryParse(amountCtrl.text.trim()) ?? 0,
        'date_depense': formatApiDate(DateTime.now()),
        'motif': motifCtrl.text.trim(),
        if (supplierCtrl.text.trim().isNotEmpty)
          'fournisseur': supplierCtrl.text.trim(),
      });
      if (mounted) showSuccessSnackBar(context, 'Dépense enregistrée.');
      await load();
    } catch (e) {
      if (mounted) showErrorSnackBar(context, e);
    }
  }

  @override
  Widget build(BuildContext context) {
    return DefaultTabController(
      length: 6,
      child: Column(
        children: [
          TabBar(
            isScrollable: true,
            tabs: [
              Tab(text: 'Factures (${invoicesList.length})'),
              Tab(text: 'Paiements (${paymentsList.length})'),
              Tab(text: 'Caisses (${cashRegistersList.length})'),
              Tab(text: 'Dépenses (${expensesList.length})'),
              Tab(text: 'Fiscalité (${taxesList.length})'),
              Tab(text: 'Clôtures (${closuresList.length})'),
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
                          child: invoicesList.isEmpty
                              ? ListView(
                                  padding: const EdgeInsets.all(16),
                                  children: const [
                                    EmptyStateCard(message: 'Aucune facture.'),
                                  ],
                                )
                              : ListView.builder(
                                  padding: const EdgeInsets.all(16),
                                  itemCount: invoicesList.length,
                                  itemBuilder: (_, i) {
                                    final inv =
                                        invoicesList[i] as Map<String, dynamic>;
                                    return Card(
                                      child: ListTile(
                                        title: Text(inv['numero'].toString()),
                                        subtitle: Text(
                                          '${formatDisplayDate(inv['date_emission'])} • ${formatHtg(inv['montant_total_htg'])}',
                                        ),
                                        trailing: StatusBadge(
                                          status: inv['statut'].toString(),
                                        ),
                                        onTap: () => _showInvoiceDetail(inv),
                                      ),
                                    );
                                  },
                                ),
                        ),
                        floatingActionButton: FloatingActionButton(
                          heroTag: 'invoice_fab',
                          onPressed: _createInvoice,
                          child: const Icon(Icons.add),
                        ),
                      ),
                      RefreshIndicator(
                        onRefresh: load,
                        child: paymentsList.isEmpty
                            ? ListView(
                                padding: const EdgeInsets.all(16),
                                children: const [
                                  EmptyStateCard(message: 'Aucun paiement.'),
                                ],
                              )
                            : ListView.builder(
                                padding: const EdgeInsets.all(16),
                                itemCount: paymentsList.length,
                                itemBuilder: (_, i) {
                                  final p =
                                      paymentsList[i] as Map<String, dynamic>;
                                  return Card(
                                    child: ListTile(
                                      title: Text(
                                        '${p['reference']} • ${formatHtg(p['montant_htg'])}',
                                      ),
                                      subtitle: Text(
                                        '${statusLabel(p['moyen'].toString())} • ${formatDisplayDateTime(p['date_paiement'])}',
                                      ),
                                      trailing: PopupMenuButton<String>(
                                        onSelected: (action) {
                                          if (action == 'receipt') {
                                            _showPaymentReceipt(p);
                                          }
                                          if (action == 'refund') {
                                            _refundPayment(p);
                                          }
                                        },
                                        itemBuilder: (_) => [
                                          const PopupMenuItem(
                                            value: 'receipt',
                                            child: Text('Afficher le reçu'),
                                          ),
                                          if (p['statut'] == 'CONFIRME')
                                            const PopupMenuItem(
                                              value: 'refund',
                                              child: Text('Rembourser'),
                                            ),
                                        ],
                                        child: StatusBadge(
                                          status: p['statut'].toString(),
                                        ),
                                      ),
                                      onTap: () => _showPaymentReceipt(p),
                                    ),
                                  );
                                },
                              ),
                      ),
                      Scaffold(
                        body: RefreshIndicator(
                          onRefresh: load,
                          child: cashRegistersList.isEmpty
                              ? ListView(
                                  padding: const EdgeInsets.all(16),
                                  children: const [
                                    EmptyStateCard(message: 'Aucune caisse.'),
                                  ],
                                )
                              : ListView.builder(
                                  padding: const EdgeInsets.all(16),
                                  itemCount: cashRegistersList.length,
                                  itemBuilder: (_, i) {
                                    final c =
                                        cashRegistersList[i]
                                            as Map<String, dynamic>;
                                    final isOpen = c['statut'] == 'OUVERTE';
                                    return Card(
                                      child: ListTile(
                                        title: Text(
                                          '${c['nom']} (${c['code']})',
                                        ),
                                        subtitle: Text(
                                          'Solde théorique : ${formatHtg(c['solde_theorique_htg'])}',
                                        ),
                                        onTap: () => _showCashMovements(c),
                                        trailing: Wrap(
                                          spacing: 4,
                                          children: [
                                            IconButton(
                                              tooltip: 'Mouvements',
                                              onPressed: () =>
                                                  _createCashMovement(c),
                                              icon: const Icon(Icons.swap_vert),
                                            ),
                                            isOpen
                                                ? OutlinedButton(
                                                    onPressed: () =>
                                                        _closeCashRegister(c),
                                                    child: const Text(
                                                      'Clôturer',
                                                    ),
                                                  )
                                                : FilledButton.tonal(
                                                    onPressed: () =>
                                                        _openCashRegister(c),
                                                    child: const Text('Ouvrir'),
                                                  ),
                                          ],
                                        ),
                                      ),
                                    );
                                  },
                                ),
                        ),
                        floatingActionButton: FloatingActionButton(
                          heroTag: 'cash_fab',
                          onPressed: _createCashRegister,
                          child: const Icon(Icons.add),
                        ),
                      ),
                      Scaffold(
                        body: RefreshIndicator(
                          onRefresh: load,
                          child: expensesList.isEmpty
                              ? ListView(
                                  padding: const EdgeInsets.all(16),
                                  children: const [
                                    EmptyStateCard(message: 'Aucune dépense.'),
                                  ],
                                )
                              : ListView.builder(
                                  padding: const EdgeInsets.all(16),
                                  itemCount: expensesList.length,
                                  itemBuilder: (_, i) {
                                    final e =
                                        expensesList[i] as Map<String, dynamic>;
                                    return Card(
                                      child: ListTile(
                                        title: Text(
                                          '${e['categorie']} — ${formatHtg(e['montant_htg'])}',
                                        ),
                                        subtitle: Text(
                                          '${e['motif']} • ${formatDisplayDate(e['date_depense'])}',
                                        ),
                                      ),
                                    );
                                  },
                                ),
                        ),
                        floatingActionButton: FloatingActionButton(
                          heroTag: 'exp_fab',
                          onPressed: _createExpense,
                          child: const Icon(Icons.add),
                        ),
                      ),
                      Scaffold(
                        body: RefreshIndicator(
                          onRefresh: load,
                          child: taxesList.isEmpty
                              ? ListView(
                                  padding: const EdgeInsets.all(16),
                                  children: const [
                                    EmptyStateCard(
                                      message: 'Aucune taxe configurée.',
                                    ),
                                  ],
                                )
                              : ListView(
                                  padding: const EdgeInsets.all(16),
                                  children: taxesList.map((raw) {
                                    final tax = raw as Map<String, dynamic>;
                                    final rate =
                                        double.tryParse(
                                          tax['taux'].toString(),
                                        ) ??
                                        0;
                                    return Card(
                                      child: ListTile(
                                        title: Text(tax['nom'].toString()),
                                        subtitle: Text(
                                          '${(rate * 100).toStringAsFixed(2)} % • ${tax['code']}',
                                        ),
                                        leading: StatusBadge(
                                          status: tax['actif'] == true
                                              ? 'ACTIF'
                                              : 'INACTIF',
                                        ),
                                        trailing: IconButton(
                                          tooltip: 'Modifier',
                                          onPressed: () => _createTax(tax),
                                          icon: const Icon(Icons.edit_outlined),
                                        ),
                                      ),
                                    );
                                  }).toList(),
                                ),
                        ),
                        floatingActionButton: FloatingActionButton(
                          heroTag: 'tax_fab',
                          onPressed: () => _createTax(),
                          child: const Icon(Icons.add),
                        ),
                      ),
                      RefreshIndicator(
                        onRefresh: load,
                        child: closuresList.isEmpty
                            ? ListView(
                                padding: const EdgeInsets.all(16),
                                children: const [
                                  EmptyStateCard(
                                    message: 'Aucune clôture de caisse.',
                                  ),
                                ],
                              )
                            : ListView.builder(
                                padding: const EdgeInsets.all(16),
                                itemCount: closuresList.length,
                                itemBuilder: (_, i) {
                                  final closure =
                                      closuresList[i] as Map<String, dynamic>;
                                  return Card(
                                    child: ListTile(
                                      title: Text(
                                        'Clôture — ${formatDisplayDateTime(closure['soumise_le'])}',
                                      ),
                                      subtitle: Text(
                                        'Théorique : ${formatHtg(closure['solde_theorique_htg'])} • '
                                        'Compté : ${formatHtg(closure['montant_compte_htg'])} • '
                                        'Écart : ${formatHtg(closure['ecart_htg'])}',
                                      ),
                                      isThreeLine: true,
                                      trailing: closure['statut'] == 'VALIDEE'
                                          ? StatusBadge(status: 'VALIDEE')
                                          : FilledButton.tonal(
                                              onPressed: () =>
                                                  _validateClosure(closure),
                                              child: const Text('Valider'),
                                            ),
                                    ),
                                  );
                                },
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
