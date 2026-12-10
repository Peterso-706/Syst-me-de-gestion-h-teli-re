import 'package:material_ui/material_ui.dart';

import '../../api_client.dart';
import '../../widgets/common_widgets.dart';

class UsersPage extends StatefulWidget {
  const UsersPage({
    super.key,
    required this.api,
    required this.establishment,
    required this.profile,
  });

  final ApiClient api;
  final Map<String, dynamic> establishment;
  final Map<String, dynamic> profile;

  @override
  State<UsersPage> createState() => _UsersPageState();
}

class _UsersPageState extends State<UsersPage> {
  static const roles = <(String, String)>[
    ('RECEPTIONNISTE', 'Réceptionniste'),
    ('COMPTABLE_CAISSIER', 'Comptable / Caissier'),
    ('RESPONSABLE_RH', 'Responsable RH'),
    ('RESPONSABLE_STOCK', 'Responsable stock'),
    ('RESPONSABLE_ENTRETIEN', 'Responsable entretien'),
  ];

  bool loading = true;
  String? error;
  List<dynamic> users = [];
  List<dynamic> centralRoles = [];
  List<dynamic> establishments = [];

  String get estabId => widget.establishment['id'].toString();

  bool get isCentral {
    final profileRoles = (widget.profile['roles'] as List<dynamic>? ?? [])
        .map((role) => role.toString())
        .toSet();
    return widget.profile['est_super_admin'] == true ||
        profileRoles.intersection({
          'SUPER_ADMIN',
          'PROPRIETAIRE',
          'DIRECTION_GENERALE',
        }).isNotEmpty;
  }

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
      if (isCentral) {
        final results = await Future.wait<dynamic>([
          widget.api.centralUsers(),
          widget.api.centralUserRoles(),
          widget.api.establishments(),
        ]);
        final userResponse = results[0] as Map<String, dynamic>;
        users = userResponse['elements'] as List<dynamic>? ?? [];
        centralRoles = results[1] as List<dynamic>;
        establishments = results[2] as List<dynamic>;
      } else {
        users = await widget.api.establishmentUsers(estabId);
      }
    } catch (e) {
      error = e.toString().replaceFirst('Exception: ', '');
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  Future<void> createUser() async {
    final firstCtrl = TextEditingController();
    final lastCtrl = TextEditingController();
    final emailCtrl = TextEditingController();
    final phoneCtrl = TextEditingController();
    final passwordCtrl = TextEditingController();
    String localRole = roles.first.$1;
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: const Text('Créer un compte équipe'),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                TextField(
                  controller: firstCtrl,
                  decoration: const InputDecoration(labelText: 'Prénom *'),
                ),
                const SizedBox(height: 8),
                TextField(
                  controller: lastCtrl,
                  decoration: const InputDecoration(labelText: 'Nom *'),
                ),
                const SizedBox(height: 8),
                TextField(
                  controller: emailCtrl,
                  keyboardType: TextInputType.emailAddress,
                  decoration: const InputDecoration(labelText: 'Courriel *'),
                ),
                const SizedBox(height: 8),
                if (!isCentral) ...[
                  TextField(
                    controller: phoneCtrl,
                    keyboardType: TextInputType.phone,
                    decoration: const InputDecoration(labelText: 'Téléphone'),
                  ),
                  const SizedBox(height: 8),
                ],
                TextField(
                  controller: passwordCtrl,
                  obscureText: true,
                  decoration: InputDecoration(
                    labelText:
                        'Mot de passe initial (${isCentral ? 8 : 10} caractères min.) *',
                  ),
                ),
                const SizedBox(height: 8),
                if (!isCentral)
                  DropdownButtonFormField<String>(
                    initialValue: localRole,
                    decoration: const InputDecoration(
                      labelText: 'Rôle à attribuer',
                    ),
                    items: roles
                        .map(
                          (item) => DropdownMenuItem(
                            value: item.$1,
                            child: Text(item.$2),
                          ),
                        )
                        .toList(),
                    onChanged: (value) =>
                        setDialogState(() => localRole = value ?? localRole),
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
              child: const Text('Créer le compte'),
            ),
          ],
        ),
      ),
    );
    if (!mounted || ok != true) return;
    if (firstCtrl.text.trim().isEmpty ||
        lastCtrl.text.trim().isEmpty ||
        !emailCtrl.text.trim().contains('@') ||
        passwordCtrl.text.length < (isCentral ? 8 : 10)) {
      showErrorSnackBar(
        context,
        'Saisissez un prénom, un nom, un courriel valide et un mot de passe de ${isCentral ? 8 : 10} caractères.',
      );
      return;
    }

    Map<String, dynamic> created;
    try {
      final payload = {
        'prenom': firstCtrl.text.trim(),
        'nom': lastCtrl.text.trim(),
        'email': emailCtrl.text.trim(),
        'mot_de_passe': passwordCtrl.text,
        if (!isCentral && phoneCtrl.text.trim().isNotEmpty)
          'telephone': phoneCtrl.text.trim(),
      };
      created = isCentral
          ? await widget.api.createCentralUser(payload)
          : await widget.api.createEstablishmentUser(estabId, payload);
    } catch (e) {
      if (!mounted) return;
      showErrorSnackBar(context, e);
      return;
    }

    if (isCentral) {
      if (mounted) showSuccessSnackBar(context, 'Compte créé.');
    } else {
      try {
        await widget.api.assignEstablishmentUserRole(
          estabId,
          created['id'].toString(),
          localRole,
        );
        if (mounted) {
          showSuccessSnackBar(context, 'Compte créé et rôle attribué.');
        }
      } catch (e) {
        if (mounted) {
          showErrorSnackBar(
            context,
            'Le compte a été créé, mais le rôle n’a pas pu être attribué : $e',
          );
        }
      }
    }
    await load();
  }

  Future<void> assignRole(Map<String, dynamic> user) async {
    String selected = roles.first.$1;
    final role = await showDialog<String>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: Text('Attribuer un rôle à ${user['prenom']} ${user['nom']}'),
          content: DropdownButtonFormField<String>(
            initialValue: selected,
            decoration: const InputDecoration(labelText: 'Rôle'),
            items: roles
                .map(
                  (item) =>
                      DropdownMenuItem(value: item.$1, child: Text(item.$2)),
                )
                .toList(),
            onChanged: (value) =>
                setDialogState(() => selected = value ?? selected),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: const Text('Annuler'),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(ctx, selected),
              child: const Text('Attribuer'),
            ),
          ],
        ),
      ),
    );
    if (role == null) return;
    try {
      await widget.api.assignEstablishmentUserRole(
        estabId,
        user['id'].toString(),
        role,
      );
      if (mounted) showSuccessSnackBar(context, 'Rôle attribué.');
      await load();
    } catch (e) {
      if (mounted) showErrorSnackBar(context, e);
    }
  }

  Future<void> editUser(Map<String, dynamic> user) async {
    final firstCtrl = TextEditingController(
      text: user['prenom']?.toString() ?? '',
    );
    final lastCtrl = TextEditingController(text: user['nom']?.toString() ?? '');
    final phoneCtrl = TextEditingController(
      text: user['telephone']?.toString() ?? '',
    );
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Modifier le compte'),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: firstCtrl,
                decoration: const InputDecoration(labelText: 'Prénom *'),
              ),
              const SizedBox(height: 8),
              TextField(
                controller: lastCtrl,
                decoration: const InputDecoration(labelText: 'Nom *'),
              ),
              const SizedBox(height: 8),
              TextField(
                controller: phoneCtrl,
                keyboardType: TextInputType.phone,
                decoration: const InputDecoration(labelText: 'Téléphone'),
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
    if (ok != true) {
      firstCtrl.dispose();
      lastCtrl.dispose();
      phoneCtrl.dispose();
      return;
    }
    if (firstCtrl.text.trim().isEmpty || lastCtrl.text.trim().isEmpty) {
      firstCtrl.dispose();
      lastCtrl.dispose();
      phoneCtrl.dispose();
      if (mounted) {
        showErrorSnackBar(context, 'Le prénom et le nom sont requis.');
      }
      return;
    }
    try {
      await widget.api.updateUser(user['id'].toString(), {
        'prenom': firstCtrl.text.trim(),
        'nom': lastCtrl.text.trim(),
        if (phoneCtrl.text.trim().isNotEmpty)
          'telephone': phoneCtrl.text.trim(),
      });
      if (mounted) showSuccessSnackBar(context, 'Compte modifié.');
      await load();
    } catch (e) {
      if (mounted) showErrorSnackBar(context, e);
    } finally {
      firstCtrl.dispose();
      lastCtrl.dispose();
      phoneCtrl.dispose();
    }
  }

  Future<void> changeUserStatus(Map<String, dynamic> user) async {
    final active = user['statut'] == 'ACTIF';
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(active ? 'Suspendre ce compte ?' : 'Réactiver ce compte ?'),
        content: Text(
          active
              ? 'Cet utilisateur ne pourra plus se connecter tant que son compte est suspendu.'
              : 'Cet utilisateur retrouvera l’accès selon les rôles qui lui sont attribués.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Annuler'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: Text(active ? 'Suspendre' : 'Réactiver'),
          ),
        ],
      ),
    );
    if (confirmed != true) return;
    try {
      await widget.api.setUserStatus(
        user['id'].toString(),
        active ? 'SUSPENDU' : 'ACTIF',
      );
      if (mounted) {
        showSuccessSnackBar(
          context,
          active ? 'Compte suspendu.' : 'Compte réactivé.',
        );
      }
      await load();
    } catch (e) {
      if (mounted) showErrorSnackBar(context, e);
    }
  }

  Future<void> assignCentralRole(Map<String, dynamic> user) async {
    if (centralRoles.isEmpty) {
      showErrorSnackBar(context, 'Aucun rôle disponible pour attribution.');
      return;
    }
    var roleCode = centralRoles.first['code'].toString();
    var establishmentSelection = '__central__';
    final selected = await showDialog<({String role, String establishment})>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          title: Text('Attribuer un rôle à ${user['prenom']} ${user['nom']}'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              DropdownButtonFormField<String>(
                initialValue: roleCode,
                decoration: const InputDecoration(labelText: 'Rôle'),
                items: centralRoles
                    .map(
                      (item) => DropdownMenuItem<String>(
                        value: item['code'].toString(),
                        child: Text(item['nom']?.toString() ?? item['code']),
                      ),
                    )
                    .toList(),
                onChanged: (value) =>
                    setDialogState(() => roleCode = value ?? roleCode),
              ),
              const SizedBox(height: 8),
              DropdownButtonFormField<String>(
                initialValue: establishmentSelection,
                decoration: const InputDecoration(labelText: 'Établissement'),
                items: [
                  const DropdownMenuItem(
                    value: '__central__',
                    child: Text('Accès central (tous établissements)'),
                  ),
                  ...establishments.map(
                    (item) => DropdownMenuItem<String>(
                      value: item['id'].toString(),
                      child: Text(
                        '${item['nom']} (${item['code'] ?? item['id']})',
                      ),
                    ),
                  ),
                ],
                onChanged: (value) => setDialogState(
                  () => establishmentSelection = value ?? '__central__',
                ),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: const Text('Annuler'),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(ctx, (
                role: roleCode,
                establishment: establishmentSelection,
              )),
              child: const Text('Attribuer'),
            ),
          ],
        ),
      ),
    );
    if (selected == null) return;
    try {
      await widget.api.assignCentralUserRole(
        user['id'].toString(),
        roleCode: selected.role,
        establishmentId: selected.establishment == '__central__'
            ? null
            : selected.establishment,
      );
      if (mounted) showSuccessSnackBar(context, 'Rôle attribué.');
      await load();
    } catch (e) {
      if (mounted) showErrorSnackBar(context, e);
    }
  }

  Future<void> showCentralAssignments(Map<String, dynamic> user) async {
    try {
      final detail = await widget.api.centralUser(user['id'].toString());
      if (!mounted) return;
      final assignments = detail['affectations'] as List<dynamic>? ?? [];
      await showDialog<void>(
        context: context,
        builder: (ctx) => AlertDialog(
          title: Text('Rôles de ${user['prenom']} ${user['nom']}'),
          content: SizedBox(
            width: double.maxFinite,
            child: assignments.isEmpty
                ? const Text('Aucune affectation enregistrée.')
                : ListView(
                    shrinkWrap: true,
                    children: assignments.map((assignment) {
                      final role = centralRoles
                          .cast<Map<String, dynamic>>()
                          .where(
                            (item) =>
                                item['id'].toString() ==
                                assignment['id_role']?.toString(),
                          );
                      final roleName = role.isEmpty
                          ? assignment['id_role']?.toString() ?? 'Rôle'
                          : role.first['nom']?.toString() ??
                                role.first['code']?.toString() ??
                                'Rôle';
                      final establishment = establishments
                          .cast<Map<String, dynamic>>()
                          .where(
                            (item) =>
                                item['id'].toString() ==
                                assignment['id_etablissement']?.toString(),
                          );
                      final establishmentName = establishment.isEmpty
                          ? 'Accès central'
                          : establishment.first['nom']?.toString() ??
                                'Établissement';
                      final active = assignment['actif'] == true;
                      return ListTile(
                        contentPadding: EdgeInsets.zero,
                        title: Text(roleName),
                        subtitle: Text(
                          '$establishmentName · ${active ? 'Actif' : 'Inactif'}',
                        ),
                        trailing: active
                            ? IconButton(
                                tooltip: 'Révoquer',
                                icon: const Icon(Icons.delete_outline),
                                onPressed: () async {
                                  final confirm = await showDialog<bool>(
                                    context: ctx,
                                    builder: (confirmContext) => AlertDialog(
                                      title: const Text('Révoquer ce rôle ?'),
                                      content: Text(
                                        'L’accès $roleName sera retiré.',
                                      ),
                                      actions: [
                                        TextButton(
                                          onPressed: () => Navigator.pop(
                                            confirmContext,
                                            false,
                                          ),
                                          child: const Text('Annuler'),
                                        ),
                                        FilledButton(
                                          onPressed: () => Navigator.pop(
                                            confirmContext,
                                            true,
                                          ),
                                          child: const Text('Révoquer'),
                                        ),
                                      ],
                                    ),
                                  );
                                  if (confirm != true) return;
                                  try {
                                    await widget.api.revokeCentralUserRole(
                                      user['id'].toString(),
                                      assignment['id'].toString(),
                                    );
                                    if (ctx.mounted) Navigator.pop(ctx);
                                    if (mounted) {
                                      showSuccessSnackBar(
                                        context,
                                        'Affectation révoquée.',
                                      );
                                    }
                                    await load();
                                  } catch (e) {
                                    if (mounted) showErrorSnackBar(context, e);
                                  }
                                },
                              )
                            : null,
                      );
                    }).toList(),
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
    } catch (e) {
      if (mounted) showErrorSnackBar(context, e);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: loading
          ? const Center(child: CircularProgressIndicator())
          : error != null
          ? ErrorView(message: error!, onRetry: load)
          : RefreshIndicator(
              onRefresh: load,
              child: users.isEmpty
                  ? ListView(
                      padding: const EdgeInsets.all(16),
                      children: const [
                        EmptyStateCard(
                          message: 'Aucun utilisateur pour cet établissement.',
                        ),
                      ],
                    )
                  : ListView.builder(
                      padding: const EdgeInsets.all(16),
                      itemCount: users.length,
                      itemBuilder: (_, index) {
                        final user = users[index] as Map<String, dynamic>;
                        return Card(
                          child: ListTile(
                            leading: CircleAvatar(
                              child: Text(
                                (user['prenom']?.toString().isNotEmpty == true
                                        ? user['prenom'].toString().substring(
                                            0,
                                            1,
                                          )
                                        : 'U')
                                    .toUpperCase(),
                              ),
                            ),
                            title: Text('${user['prenom']} ${user['nom']}'),
                            subtitle: Text(
                              [
                                user['email']?.toString() ?? '',
                                user['telephone']?.toString() ?? '',
                                if (user['statut'] != null)
                                  'Statut : ${user['statut'] ?? 'Inconnu'}',
                              ].where((value) => value.isNotEmpty).join('\n'),
                            ),
                            isThreeLine: true,
                            trailing: PopupMenuButton<String>(
                              onSelected: (value) {
                                if (!isCentral) {
                                  if (value == 'role') assignRole(user);
                                  return;
                                }
                                switch (value) {
                                  case 'details':
                                    showCentralAssignments(user);
                                    break;
                                  case 'edit':
                                    editUser(user);
                                    break;
                                  case 'assign':
                                    assignCentralRole(user);
                                    break;
                                  case 'status':
                                    changeUserStatus(user);
                                    break;
                                  case 'local_edit':
                                    editUser(user);
                                    break;
                                  case 'local_status':
                                    changeUserStatus(user);
                                    break;
                                }
                              },
                              itemBuilder: (_) => isCentral
                                  ? [
                                      const PopupMenuItem(
                                        value: 'details',
                                        child: Text('Rôles et affectations'),
                                      ),
                                      const PopupMenuItem(
                                        value: 'edit',
                                        child: Text('Modifier'),
                                      ),
                                      const PopupMenuItem(
                                        value: 'assign',
                                        child: Text('Attribuer un rôle'),
                                      ),
                                      PopupMenuItem(
                                        value: 'status',
                                        child: Text(
                                          user['statut'] == 'ACTIF'
                                              ? 'Suspendre'
                                              : 'Réactiver',
                                        ),
                                      ),
                                    ]
                                  : [
                                      const PopupMenuItem(
                                        value: 'local_edit',
                                        child: Text('Modifier'),
                                      ),
                                      const PopupMenuItem(
                                        value: 'role',
                                        child: Text('Attribuer un rôle'),
                                      ),
                                      PopupMenuItem(
                                        value: 'local_status',
                                        child: Text(
                                          user['statut'] == 'ACTIF'
                                              ? 'Suspendre'
                                              : 'Réactiver',
                                        ),
                                      ),
                                    ],
                            ),
                          ),
                        );
                      },
                    ),
            ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: createUser,
        icon: const Icon(Icons.person_add_alt_1),
        label: const Text('Nouvel utilisateur'),
      ),
    );
  }
}
