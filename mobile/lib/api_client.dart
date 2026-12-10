import 'dart:convert';

import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';

const _defaultApiBaseUrl = String.fromEnvironment(
  'API_BASE_URL',
  defaultValue: 'http://10.0.2.2:8000',
);

class ApiException implements Exception {
  ApiException(this.message, {this.statusCode});
  final String message;
  final int? statusCode;

  @override
  String toString() => message;
}

class ApiClient {
  ApiClient({String? baseUrl, http.Client? client})
    : baseUrl = baseUrl ?? _defaultApiBaseUrl,
      _client = client ?? http.Client();

  String baseUrl;
  final http.Client _client;
  static const _baseUrlKey = 'api_base_url';
  static const _accessTokenKey = 'access_token';
  static const _refreshTokenKey = 'refresh_token';

  Future<void> loadSavedBaseUrl() async {
    final prefs = await SharedPreferences.getInstance();
    final saved = prefs.getString(_baseUrlKey);
    if (saved != null && saved.trim().isNotEmpty) {
      baseUrl = saved.trim();
    }
  }

  Future<void> setBaseUrl(String url) async {
    final cleaned = url.trim().replaceAll(RegExp(r'/+$'), '');
    baseUrl = cleaned;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_baseUrlKey, cleaned);
  }

  Future<String?> _accessToken() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getString(_accessTokenKey);
  }

  Future<String?> _refreshToken() async {
    final prefs = await SharedPreferences.getInstance();
    return prefs.getString(_refreshTokenKey);
  }

  Future<void> _saveTokens(String access, String refresh) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_accessTokenKey, access);
    await prefs.setString(_refreshTokenKey, refresh);
  }

  Future<void> clearTokens() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_accessTokenKey);
    await prefs.remove(_refreshTokenKey);
  }

  Future<bool> hasSession() async => await _accessToken() != null;

  Uri _uri(String path, [Map<String, String?>? query]) {
    final cleanQuery = <String, String>{};
    if (query != null) {
      query.forEach((key, value) {
        if (value != null && value.isNotEmpty) {
          cleanQuery[key] = value;
        }
      });
    }
    final uri = Uri.parse('$baseUrl/api/v1$path');
    return cleanQuery.isEmpty ? uri : uri.replace(queryParameters: cleanQuery);
  }

  Future<http.Response> _authorizedRequest(
    String method,
    String path, {
    Map<String, String?>? query,
    Object? body,
    Map<String, String>? extraHeaders,
    bool retryOn401 = true,
  }) async {
    final token = await _accessToken();
    if (token == null) {
      throw ApiException('Session introuvable.', statusCode: 401);
    }

    final headers = <String, String>{
      'Content-Type': 'application/json',
      'Authorization': 'Bearer $token',
      ...?extraHeaders,
    };

    final uri = _uri(path, query);
    final encodedBody = body == null ? null : jsonEncode(body);

    http.Response response;
    switch (method) {
      case 'GET':
        response = await _client.get(uri, headers: headers);
        break;
      case 'POST':
        response = await _client.post(uri, headers: headers, body: encodedBody);
        break;
      case 'PATCH':
        response = await _client.patch(
          uri,
          headers: headers,
          body: encodedBody,
        );
        break;
      case 'PUT':
        response = await _client.put(uri, headers: headers, body: encodedBody);
        break;
      case 'DELETE':
        response = await _client.delete(uri, headers: headers);
        break;
      default:
        throw UnsupportedError('Méthode HTTP non supportée: $method');
    }

    if (response.statusCode == 401 && retryOn401) {
      final refreshed = await _tryRefresh();
      if (refreshed) {
        return _authorizedRequest(
          method,
          path,
          query: query,
          body: body,
          extraHeaders: extraHeaders,
          retryOn401: false,
        );
      }
    }

    return response;
  }

  Future<bool> _tryRefresh() async {
    final refresh = await _refreshToken();
    if (refresh == null || refresh.isEmpty) return false;
    try {
      final response = await _client.post(
        _uri('/auth/renouvellement'),
        headers: {'Content-Type': 'application/json'},
        body: jsonEncode({'jeton_renouvellement': refresh}),
      );
      if (response.statusCode >= 200 && response.statusCode < 300) {
        final data =
            jsonDecode(utf8.decode(response.bodyBytes)) as Map<String, dynamic>;
        await _saveTokens(
          data['jeton_acces'] as String,
          data['jeton_renouvellement'] as String,
        );
        return true;
      }
    } catch (_) {}
    await clearTokens();
    return false;
  }

  Map<String, dynamic> _decodeMap(http.Response response) {
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw ApiException(
        _errorMessage(response),
        statusCode: response.statusCode,
      );
    }
    return jsonDecode(utf8.decode(response.bodyBytes)) as Map<String, dynamic>;
  }

  List<dynamic> _decodeList(http.Response response) {
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw ApiException(
        _errorMessage(response),
        statusCode: response.statusCode,
      );
    }
    return jsonDecode(utf8.decode(response.bodyBytes)) as List<dynamic>;
  }

  String _errorMessage(http.Response response) {
    try {
      final data = jsonDecode(utf8.decode(response.bodyBytes));
      if (data is Map) {
        if (data['message'] is String) return data['message'] as String;
        if (data['detail'] is String) return data['detail'] as String;
        if (data['detail'] is List && (data['detail'] as List).isNotEmpty) {
          final first = (data['detail'] as List).first;
          if (first is Map && first['msg'] is String) {
            return first['msg'] as String;
          }
        }
      }
    } catch (_) {}
    return 'Erreur serveur (${response.statusCode}).';
  }

  // ==================== AUTHENTIFICATION ====================

  Future<Map<String, dynamic>> login(
    String email,
    String password, {
    String? codeMfa,
  }) async {
    final payload = <String, dynamic>{
      'email': email,
      'mot_de_passe': password,
      if (codeMfa != null && codeMfa.trim().isNotEmpty)
        'code_mfa': codeMfa.trim(),
    };
    final response = await _client.post(
      _uri('/auth/connexion'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode(payload),
    );
    final data = _decodeMap(response);
    await _saveTokens(
      data['jeton_acces'] as String,
      data['jeton_renouvellement'] as String,
    );
    return data;
  }

  Future<void> logout() async {
    try {
      await _authorizedRequest('POST', '/auth/deconnexion', retryOn401: false);
    } catch (_) {}
    await clearTokens();
  }

  Future<Map<String, dynamic>> requestPasswordRecovery(String email) async {
    final response = await _client.post(
      _uri('/auth/recuperation-mot-de-passe'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({'email': email}),
    );
    return _decodeMap(response);
  }

  Future<Map<String, dynamic>> resetPassword(
    String token,
    String newPassword,
  ) async {
    final response = await _client.post(
      _uri('/auth/reinitialisation-mot-de-passe'),
      headers: {'Content-Type': 'application/json'},
      body: jsonEncode({'jeton': token, 'nouveau_mot_de_passe': newPassword}),
    );
    return _decodeMap(response);
  }

  Future<Map<String, dynamic>> profile() async =>
      _decodeMap(await _authorizedRequest('GET', '/auth/moi'));

  Future<Map<String, dynamic>> prepareMfa() async =>
      _decodeMap(await _authorizedRequest('POST', '/auth/mfa/preparer'));

  Future<Map<String, dynamic>> activateMfa(String code) async => _decodeMap(
    await _authorizedRequest('POST', '/auth/mfa/activer', body: {'code': code}),
  );

  // ==================== ETABLISSEMENTS & RAPPORTS ====================

  Future<List<dynamic>> establishments() async =>
      _decodeList(await _authorizedRequest('GET', '/admin/etablissements'));

  Future<Map<String, dynamic>> updateEstablishment(
    String establishmentId,
    Map<String, dynamic> body,
  ) async => _decodeMap(
    await _authorizedRequest(
      'PATCH',
      '/admin/etablissements/$establishmentId',
      body: body,
    ),
  );

  Future<Map<String, dynamic>> verifyReservationOccupant(
    String establishmentId,
    String reservationId,
    String occupantId,
    Map<String, dynamic> body,
  ) async => _decodeMap(
    await _authorizedRequest(
      'PATCH',
      '/admin/etablissements/$establishmentId/reservations/$reservationId/occupants/$occupantId',
      body: body,
    ),
  );

  Future<List<dynamic>> establishmentParameters(String establishmentId) async =>
      _decodeList(
        await _authorizedRequest(
          'GET',
          '/admin/etablissements/$establishmentId/parametres',
        ),
      );

  Future<Map<String, dynamic>> setEstablishmentParameter(
    String establishmentId,
    Map<String, dynamic> body,
  ) async => _decodeMap(
    await _authorizedRequest(
      'PUT',
      '/admin/etablissements/$establishmentId/parametres',
      body: body,
    ),
  );

  Future<Map<String, dynamic>> establishmentDashboard(
    String establishmentId, {
    String? dateDebut,
    String? dateFin,
  }) async => _decodeMap(
    await _authorizedRequest(
      'GET',
      '/admin/rapports/etablissements/$establishmentId/tableau-bord',
      query: {'date_debut': dateDebut, 'date_fin': dateFin},
    ),
  );

  Future<String> exportEstablishmentReport(
    String establishmentId, {
    required String dateDebut,
    required String dateFin,
  }) async {
    final response = await _authorizedRequest(
      'GET',
      '/admin/rapports/etablissements/$establishmentId/export-csv',
      query: {'date_debut': dateDebut, 'date_fin': dateFin},
    );
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw ApiException(
        _errorMessage(response),
        statusCode: response.statusCode,
      );
    }
    return utf8.decode(response.bodyBytes);
  }

  // ==================== RESERVATIONS ====================

  Future<Map<String, dynamic>> reservations(
    String establishmentId, {
    String? status,
    String? dateDebut,
    String? dateFin,
    int page = 1,
    int taille = 50,
  }) async => _decodeMap(
    await _authorizedRequest(
      'GET',
      '/admin/etablissements/$establishmentId/reservations',
      query: {
        'statut': status,
        'date_debut': dateDebut,
        'date_fin': dateFin,
        'page': '$page',
        'taille': '$taille',
      },
    ),
  );

  Future<Map<String, dynamic>> reservationDetail(
    String establishmentId,
    String reservationId,
  ) async => _decodeMap(
    await _authorizedRequest(
      'GET',
      '/admin/etablissements/$establishmentId/reservations/$reservationId',
    ),
  );

  Future<Map<String, dynamic>> createReservation(
    String establishmentId,
    Map<String, dynamic> body,
  ) async => _decodeMap(
    await _authorizedRequest(
      'POST',
      '/admin/etablissements/$establishmentId/reservations',
      body: body,
    ),
  );

  Future<Map<String, dynamic>> updateReservation(
    String establishmentId,
    String reservationId,
    Map<String, dynamic> body,
  ) async => _decodeMap(
    await _authorizedRequest(
      'PATCH',
      '/admin/etablissements/$establishmentId/reservations/$reservationId',
      body: body,
    ),
  );

  Future<Map<String, dynamic>> transitionReservationStatus(
    String establishmentId,
    String reservationId,
    String nouveauStatut, {
    String? motif,
  }) async => _decodeMap(
    await _authorizedRequest(
      'POST',
      '/admin/etablissements/$establishmentId/reservations/$reservationId/statut',
      body: {
        'nouveau_statut': nouveauStatut,
        if (motif != null && motif.trim().isNotEmpty) 'motif': motif.trim(),
      },
    ),
  );

  Future<Map<String, dynamic>> confirmReservation(
    String establishmentId,
    String reservationId,
  ) => transitionReservationStatus(establishmentId, reservationId, 'CONFIRMEE');

  Future<List<dynamic>> reservationOccupants(
    String establishmentId,
    String reservationId,
  ) async => _decodeList(
    await _authorizedRequest(
      'GET',
      '/admin/etablissements/$establishmentId/reservations/$reservationId/occupants',
    ),
  );

  Future<List<dynamic>> addReservationOccupants(
    String establishmentId,
    String reservationId,
    List<Map<String, dynamic>> occupants,
  ) async => _decodeList(
    await _authorizedRequest(
      'POST',
      '/admin/etablissements/$establishmentId/reservations/$reservationId/occupants',
      body: occupants,
    ),
  );

  // ==================== RECEPTION ====================

  Future<List<dynamic>> expectedArrivals(
    String establishmentId, {
    String? dateCible,
  }) async => _decodeList(
    await _authorizedRequest(
      'GET',
      '/admin/etablissements/$establishmentId/reception/arrivees-attendues',
      query: {'date_cible': dateCible},
    ),
  );

  Future<List<dynamic>> stays(String establishmentId, {String? status}) async =>
      _decodeList(
        await _authorizedRequest(
          'GET',
          '/admin/etablissements/$establishmentId/reception/sejours',
          query: {'statut': status},
        ),
      );

  Future<Map<String, dynamic>> checkIn(
    String establishmentId,
    Map<String, dynamic> body,
  ) async => _decodeMap(
    await _authorizedRequest(
      'POST',
      '/admin/etablissements/$establishmentId/reception/arrivees',
      body: body,
    ),
  );

  Future<Map<String, dynamic>> changeRoom(
    String establishmentId,
    String stayId,
    Map<String, dynamic> body,
  ) async => _decodeMap(
    await _authorizedRequest(
      'POST',
      '/admin/etablissements/$establishmentId/reception/sejours/$stayId/changement-chambre',
      body: body,
    ),
  );

  Future<Map<String, dynamic>> addStayService(
    String establishmentId,
    String stayId,
    Map<String, dynamic> body,
  ) async => _decodeMap(
    await _authorizedRequest(
      'POST',
      '/admin/etablissements/$establishmentId/reception/sejours/$stayId/prestations',
      body: body,
    ),
  );

  Future<Map<String, dynamic>> checkOut(
    String establishmentId,
    String stayId,
    Map<String, dynamic> body,
  ) async => _decodeMap(
    await _authorizedRequest(
      'POST',
      '/admin/etablissements/$establishmentId/reception/sejours/$stayId/depart',
      body: body,
    ),
  );

  // ==================== HEBERGEMENT ====================

  Future<List<dynamic>> categories(String establishmentId) async => _decodeList(
    await _authorizedRequest(
      'GET',
      '/admin/etablissements/$establishmentId/hebergement/categories',
    ),
  );

  Future<List<dynamic>> roomEquipments(String establishmentId) async =>
      _decodeList(
        await _authorizedRequest(
          'GET',
          '/admin/etablissements/$establishmentId/hebergement/equipements',
        ),
      );

  Future<Map<String, dynamic>> createRoomEquipment(
    String establishmentId,
    Map<String, dynamic> body,
  ) async => _decodeMap(
    await _authorizedRequest(
      'POST',
      '/admin/etablissements/$establishmentId/hebergement/equipements',
      body: body,
    ),
  );

  Future<Map<String, dynamic>> updateRoomEquipment(
    String establishmentId,
    String equipmentId,
    Map<String, dynamic> body,
  ) async => _decodeMap(
    await _authorizedRequest(
      'PATCH',
      '/admin/etablissements/$establishmentId/hebergement/equipements/$equipmentId',
      body: body,
    ),
  );

  Future<Map<String, dynamic>> addRoomEquipment(
    String establishmentId,
    String roomId,
    String equipmentId,
  ) async => _decodeMap(
    await _authorizedRequest(
      'POST',
      '/admin/etablissements/$establishmentId/hebergement/chambres/$roomId/equipements/$equipmentId',
    ),
  );

  Future<Map<String, dynamic>> createCategory(
    String establishmentId,
    Map<String, dynamic> body,
  ) async => _decodeMap(
    await _authorizedRequest(
      'POST',
      '/admin/etablissements/$establishmentId/hebergement/categories',
      body: body,
    ),
  );

  Future<Map<String, dynamic>> updateCategory(
    String establishmentId,
    String categoryId,
    Map<String, dynamic> body,
  ) async => _decodeMap(
    await _authorizedRequest(
      'PATCH',
      '/admin/etablissements/$establishmentId/hebergement/categories/$categoryId',
      body: body,
    ),
  );

  Future<List<dynamic>> roomTariffs(String establishmentId) async =>
      _decodeList(
        await _authorizedRequest(
          'GET',
          '/admin/etablissements/$establishmentId/hebergement/tarifs',
        ),
      );

  Future<Map<String, dynamic>> createRoomTariff(
    String establishmentId,
    Map<String, dynamic> body,
  ) async => _decodeMap(
    await _authorizedRequest(
      'POST',
      '/admin/etablissements/$establishmentId/hebergement/tarifs',
      body: body,
    ),
  );

  Future<Map<String, dynamic>> updateRoomTariff(
    String establishmentId,
    String tariffId,
    Map<String, dynamic> body,
  ) async => _decodeMap(
    await _authorizedRequest(
      'PATCH',
      '/admin/etablissements/$establishmentId/hebergement/tarifs/$tariffId',
      body: body,
    ),
  );

  Future<List<dynamic>> rooms(String establishmentId) async => _decodeList(
    await _authorizedRequest(
      'GET',
      '/admin/etablissements/$establishmentId/hebergement/chambres',
    ),
  );

  Future<Map<String, dynamic>> createRoom(
    String establishmentId,
    Map<String, dynamic> body,
  ) async => _decodeMap(
    await _authorizedRequest(
      'POST',
      '/admin/etablissements/$establishmentId/hebergement/chambres',
      body: body,
    ),
  );

  Future<Map<String, dynamic>> updateRoom(
    String establishmentId,
    String roomId,
    Map<String, dynamic> body,
  ) async => _decodeMap(
    await _authorizedRequest(
      'PATCH',
      '/admin/etablissements/$establishmentId/hebergement/chambres/$roomId',
      body: body,
    ),
  );

  Future<Map<String, dynamic>> changeRoomStatus(
    String establishmentId,
    String roomId,
    Map<String, dynamic> body,
  ) async => _decodeMap(
    await _authorizedRequest(
      'PATCH',
      '/admin/etablissements/$establishmentId/hebergement/chambres/$roomId/statut',
      body: body,
    ),
  );

  Future<List<dynamic>> roomBlocks(String establishmentId) async => _decodeList(
    await _authorizedRequest(
      'GET',
      '/admin/etablissements/$establishmentId/hebergement/blocages',
    ),
  );

  Future<Map<String, dynamic>> createRoomBlock(
    String establishmentId,
    Map<String, dynamic> body,
  ) async => _decodeMap(
    await _authorizedRequest(
      'POST',
      '/admin/etablissements/$establishmentId/hebergement/blocages',
      body: body,
    ),
  );

  Future<Map<String, dynamic>> updateRoomBlock(
    String establishmentId,
    String blockId,
    Map<String, dynamic> body,
  ) async => _decodeMap(
    await _authorizedRequest(
      'PATCH',
      '/admin/etablissements/$establishmentId/hebergement/blocages/$blockId',
      body: body,
    ),
  );

  Future<List<dynamic>> adminAvailability(
    String establishmentId, {
    required String dateArrivee,
    required String dateDepart,
    int capaciteMin = 1,
    String? idCategorie,
    String modeSejour = 'JOUR',
    String? dateHeureArrivee,
    String? dateHeureDepart,
  }) async => _decodeList(
    await _authorizedRequest(
      'GET',
      '/admin/etablissements/$establishmentId/hebergement/disponibilites',
      query: {
        'date_arrivee': dateArrivee,
        'date_depart': dateDepart,
        'capacite_min': '$capaciteMin',
        'id_categorie': idCategorie,
        'mode_sejour': modeSejour,
        'date_heure_arrivee': dateHeureArrivee,
        'date_heure_depart': dateHeureDepart,
      },
    ),
  );

  // ==================== CLIENTS ====================

  Future<Map<String, dynamic>> clients(
    String establishmentId, {
    String? search,
    int page = 1,
    int taille = 50,
  }) async => _decodeMap(
    await _authorizedRequest(
      'GET',
      '/admin/etablissements/$establishmentId/clients',
      query: {'recherche': search, 'page': '$page', 'taille': '$taille'},
    ),
  );

  Future<Map<String, dynamic>> createClient(
    String establishmentId,
    Map<String, dynamic> body,
  ) async => _decodeMap(
    await _authorizedRequest(
      'POST',
      '/admin/etablissements/$establishmentId/clients',
      body: body,
    ),
  );

  Future<Map<String, dynamic>> updateClient(
    String establishmentId,
    String clientId,
    Map<String, dynamic> body,
  ) async => _decodeMap(
    await _authorizedRequest(
      'PATCH',
      '/admin/etablissements/$establishmentId/clients/$clientId',
      body: body,
    ),
  );

  // ==================== FACTURATION & PAIEMENTS ====================

  Future<List<dynamic>> invoices(String establishmentId) async => _decodeList(
    await _authorizedRequest(
      'GET',
      '/admin/etablissements/$establishmentId/factures',
    ),
  );

  Future<Map<String, dynamic>> invoiceDetail(
    String establishmentId,
    String invoiceId,
  ) async => _decodeMap(
    await _authorizedRequest(
      'GET',
      '/admin/etablissements/$establishmentId/factures/$invoiceId',
    ),
  );

  Future<Map<String, dynamic>> createInvoice(
    String establishmentId,
    Map<String, dynamic> body,
  ) async => _decodeMap(
    await _authorizedRequest(
      'POST',
      '/admin/etablissements/$establishmentId/factures',
      body: body,
    ),
  );

  Future<Map<String, dynamic>> createCreditNote(
    String establishmentId,
    String invoiceId,
    Map<String, dynamic> body,
  ) async => _decodeMap(
    await _authorizedRequest(
      'POST',
      '/admin/etablissements/$establishmentId/factures/$invoiceId/notes-credit',
      body: body,
    ),
  );

  Future<List<dynamic>> taxes(String establishmentId) async => _decodeList(
    await _authorizedRequest(
      'GET',
      '/admin/etablissements/$establishmentId/factures/taxes',
    ),
  );

  Future<Map<String, dynamic>> createTax(
    String establishmentId,
    Map<String, dynamic> body,
  ) async => _decodeMap(
    await _authorizedRequest(
      'POST',
      '/admin/etablissements/$establishmentId/factures/taxes',
      body: body,
    ),
  );

  Future<Map<String, dynamic>> updateTax(
    String establishmentId,
    String taxId,
    Map<String, dynamic> body,
  ) async => _decodeMap(
    await _authorizedRequest(
      'PATCH',
      '/admin/etablissements/$establishmentId/factures/taxes/$taxId',
      body: body,
    ),
  );

  Future<List<dynamic>> payments(String establishmentId) async => _decodeList(
    await _authorizedRequest(
      'GET',
      '/admin/etablissements/$establishmentId/paiements',
    ),
  );

  Future<Map<String, dynamic>> createPayment(
    String establishmentId,
    Map<String, dynamic> body, {
    String? idempotencyKey,
  }) async => _decodeMap(
    await _authorizedRequest(
      'POST',
      '/admin/etablissements/$establishmentId/paiements',
      body: body,
      extraHeaders: idempotencyKey != null
          ? {'Idempotency-Key': idempotencyKey}
          : null,
    ),
  );

  Future<Map<String, dynamic>> paymentReceipt(
    String establishmentId,
    String paymentId,
  ) async => _decodeMap(
    await _authorizedRequest(
      'GET',
      '/admin/etablissements/$establishmentId/paiements/$paymentId/recu',
    ),
  );

  Future<Map<String, dynamic>> createRefund(
    String establishmentId,
    Map<String, dynamic> body, {
    String? idempotencyKey,
  }) async => _decodeMap(
    await _authorizedRequest(
      'POST',
      '/admin/etablissements/$establishmentId/paiements/remboursements',
      body: body,
      extraHeaders: idempotencyKey != null
          ? {'Idempotency-Key': idempotencyKey}
          : null,
    ),
  );

  // ==================== FINANCES & CAISSES ====================

  Future<List<dynamic>> cashRegisters(String establishmentId) async =>
      _decodeList(
        await _authorizedRequest(
          'GET',
          '/admin/etablissements/$establishmentId/finances/caisses',
        ),
      );

  Future<Map<String, dynamic>> createCashRegister(
    String establishmentId,
    Map<String, dynamic> body,
  ) async => _decodeMap(
    await _authorizedRequest(
      'POST',
      '/admin/etablissements/$establishmentId/finances/caisses',
      body: body,
    ),
  );

  Future<Map<String, dynamic>> openCashRegister(
    String establishmentId,
    String caisseId,
    Map<String, dynamic> body,
  ) async => _decodeMap(
    await _authorizedRequest(
      'POST',
      '/admin/etablissements/$establishmentId/finances/caisses/$caisseId/ouvrir',
      body: body,
    ),
  );

  Future<List<dynamic>> cashMovements(
    String establishmentId,
    String caisseId,
  ) async => _decodeList(
    await _authorizedRequest(
      'GET',
      '/admin/etablissements/$establishmentId/finances/caisses/$caisseId/mouvements',
    ),
  );

  Future<Map<String, dynamic>> createCashMovement(
    String establishmentId,
    String caisseId,
    Map<String, dynamic> body,
  ) async => _decodeMap(
    await _authorizedRequest(
      'POST',
      '/admin/etablissements/$establishmentId/finances/caisses/$caisseId/mouvements',
      body: body,
    ),
  );

  Future<Map<String, dynamic>> closeCashRegister(
    String establishmentId,
    String caisseId,
    Map<String, dynamic> body,
  ) async => _decodeMap(
    await _authorizedRequest(
      'POST',
      '/admin/etablissements/$establishmentId/finances/caisses/$caisseId/cloturer',
      body: body,
    ),
  );

  Future<List<dynamic>> closures(String establishmentId) async => _decodeList(
    await _authorizedRequest(
      'GET',
      '/admin/etablissements/$establishmentId/finances/clotures',
    ),
  );

  Future<Map<String, dynamic>> validateClosure(
    String establishmentId,
    String closureId,
  ) async => _decodeMap(
    await _authorizedRequest(
      'POST',
      '/admin/etablissements/$establishmentId/finances/clotures/$closureId/valider',
    ),
  );

  Future<List<dynamic>> expenses(String establishmentId) async => _decodeList(
    await _authorizedRequest(
      'GET',
      '/admin/etablissements/$establishmentId/finances/depenses',
    ),
  );

  Future<Map<String, dynamic>> createExpense(
    String establishmentId,
    Map<String, dynamic> body,
  ) async => _decodeMap(
    await _authorizedRequest(
      'POST',
      '/admin/etablissements/$establishmentId/finances/depenses',
      body: body,
    ),
  );

  // ==================== OPERATIONS ====================

  Future<List<dynamic>> housekeepingTasks(String establishmentId) async =>
      _decodeList(
        await _authorizedRequest(
          'GET',
          '/admin/etablissements/$establishmentId/operations/entretien/taches',
        ),
      );

  Future<Map<String, dynamic>> createHousekeepingTask(
    String establishmentId,
    Map<String, dynamic> body,
  ) async => _decodeMap(
    await _authorizedRequest(
      'POST',
      '/admin/etablissements/$establishmentId/operations/entretien/taches',
      body: body,
    ),
  );

  Future<Map<String, dynamic>> updateHousekeepingTask(
    String establishmentId,
    String taskId,
    String statut,
  ) async => _decodeMap(
    await _authorizedRequest(
      'PATCH',
      '/admin/etablissements/$establishmentId/operations/entretien/taches/$taskId',
      body: {'statut': statut},
    ),
  );

  Future<List<dynamic>> maintenanceRequests(
    String establishmentId,
  ) async => _decodeList(
    await _authorizedRequest(
      'GET',
      '/admin/etablissements/$establishmentId/operations/maintenance/demandes',
    ),
  );

  Future<Map<String, dynamic>> createMaintenanceRequest(
    String establishmentId,
    Map<String, dynamic> body,
  ) async => _decodeMap(
    await _authorizedRequest(
      'POST',
      '/admin/etablissements/$establishmentId/operations/maintenance/demandes',
      body: body,
    ),
  );

  Future<Map<String, dynamic>> updateMaintenanceRequest(
    String establishmentId,
    String requestId,
    String statut,
  ) async => _decodeMap(
    await _authorizedRequest(
      'PATCH',
      '/admin/etablissements/$establishmentId/operations/maintenance/demandes/$requestId',
      body: {'statut': statut},
    ),
  );

  Future<List<dynamic>> restaurantProducts(
    String establishmentId,
  ) async => _decodeList(
    await _authorizedRequest(
      'GET',
      '/admin/etablissements/$establishmentId/operations/restauration/produits',
    ),
  );

  Future<Map<String, dynamic>> createRestaurantProduct(
    String establishmentId,
    Map<String, dynamic> body,
  ) async => _decodeMap(
    await _authorizedRequest(
      'POST',
      '/admin/etablissements/$establishmentId/operations/restauration/produits',
      body: body,
    ),
  );

  Future<Map<String, dynamic>> updateRestaurantProduct(
    String establishmentId,
    String productId,
    Map<String, dynamic> body,
  ) async => _decodeMap(
    await _authorizedRequest(
      'PATCH',
      '/admin/etablissements/$establishmentId/operations/restauration/produits/$productId',
      body: body,
    ),
  );

  Future<List<dynamic>> restaurantOrders(
    String establishmentId,
  ) async => _decodeList(
    await _authorizedRequest(
      'GET',
      '/admin/etablissements/$establishmentId/operations/restauration/commandes',
    ),
  );

  Future<Map<String, dynamic>> createRestaurantOrder(
    String establishmentId,
    Map<String, dynamic> body,
  ) async => _decodeMap(
    await _authorizedRequest(
      'POST',
      '/admin/etablissements/$establishmentId/operations/restauration/commandes',
      body: body,
    ),
  );

  Future<Map<String, dynamic>> updateRestaurantOrderStatus(
    String establishmentId,
    String orderId,
    String statut,
  ) async => _decodeMap(
    await _authorizedRequest(
      'PATCH',
      '/admin/etablissements/$establishmentId/operations/restauration/commandes/$orderId',
      body: {'statut': statut},
    ),
  );

  Future<List<dynamic>> stockItems(String establishmentId) async => _decodeList(
    await _authorizedRequest(
      'GET',
      '/admin/etablissements/$establishmentId/operations/stocks/articles',
    ),
  );

  Future<List<dynamic>> stockAlerts(String establishmentId) async =>
      _decodeList(
        await _authorizedRequest(
          'GET',
          '/admin/etablissements/$establishmentId/operations/stocks/alertes',
        ),
      );

  Future<Map<String, dynamic>> createStockItem(
    String establishmentId,
    Map<String, dynamic> body,
  ) async => _decodeMap(
    await _authorizedRequest(
      'POST',
      '/admin/etablissements/$establishmentId/operations/stocks/articles',
      body: body,
    ),
  );

  Future<Map<String, dynamic>> createStockMovement(
    String establishmentId,
    String articleId,
    Map<String, dynamic> body,
  ) async => _decodeMap(
    await _authorizedRequest(
      'POST',
      '/admin/etablissements/$establishmentId/operations/stocks/articles/$articleId/mouvements',
      body: body,
    ),
  );

  Future<List<dynamic>> employees(String establishmentId) async => _decodeList(
    await _authorizedRequest(
      'GET',
      '/admin/etablissements/$establishmentId/operations/employes',
    ),
  );

  Future<Map<String, dynamic>> createEmployee(
    String establishmentId,
    Map<String, dynamic> body,
  ) async => _decodeMap(
    await _authorizedRequest(
      'POST',
      '/admin/etablissements/$establishmentId/operations/employes',
      body: body,
    ),
  );

  Future<Map<String, dynamic>> updateEmployee(
    String establishmentId,
    String employeeId,
    Map<String, dynamic> body,
  ) async => _decodeMap(
    await _authorizedRequest(
      'PATCH',
      '/admin/etablissements/$establishmentId/operations/employes/$employeeId',
      body: body,
    ),
  );

  // ==================== UTILISATEURS & AUDIT ====================

  Future<List<dynamic>> establishmentUsers(String establishmentId) async =>
      _decodeList(
        await _authorizedRequest(
          'GET',
          '/admin/etablissements/$establishmentId/utilisateurs',
        ),
      );

  Future<Map<String, dynamic>> createEstablishmentUser(
    String establishmentId,
    Map<String, dynamic> body,
  ) async => _decodeMap(
    await _authorizedRequest(
      'POST',
      '/admin/etablissements/$establishmentId/utilisateurs',
      body: body,
    ),
  );

  Future<Map<String, dynamic>> assignEstablishmentUserRole(
    String establishmentId,
    String userId,
    String roleCode,
  ) async => _decodeMap(
    await _authorizedRequest(
      'POST',
      '/admin/etablissements/$establishmentId/utilisateurs/$userId/affectations',
      body: {'code_role': roleCode},
    ),
  );

  Future<Map<String, dynamic>> centralUsers({int taille = 100}) async =>
      _decodeMap(
        await _authorizedRequest(
          'GET',
          '/admin/utilisateurs',
          query: {'taille': '$taille'},
        ),
      );

  Future<List<dynamic>> centralUserRoles() async =>
      _decodeList(await _authorizedRequest('GET', '/admin/utilisateurs/roles'));

  Future<Map<String, dynamic>> centralUser(String userId) async => _decodeMap(
    await _authorizedRequest('GET', '/admin/utilisateurs/$userId'),
  );

  Future<Map<String, dynamic>> createCentralUser(
    Map<String, dynamic> body,
  ) async => _decodeMap(
    await _authorizedRequest('POST', '/admin/utilisateurs', body: body),
  );

  Future<Map<String, dynamic>> updateUser(
    String userId,
    Map<String, dynamic> body,
  ) async => _decodeMap(
    await _authorizedRequest(
      'PATCH',
      '/admin/utilisateurs/$userId',
      body: body,
    ),
  );

  Future<void> setUserStatus(String userId, String status) async {
    final response = await _authorizedRequest(
      'PATCH',
      '/admin/utilisateurs/$userId/statut',
      body: {'statut': status},
    );
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw ApiException(
        _errorMessage(response),
        statusCode: response.statusCode,
      );
    }
  }

  Future<void> assignCentralUserRole(
    String userId, {
    required String roleCode,
    String? establishmentId,
  }) async {
    final response = await _authorizedRequest(
      'POST',
      '/admin/utilisateurs/$userId/affectations',
      body: {'code_role': roleCode, 'id_etablissement': establishmentId},
    );
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw ApiException(
        _errorMessage(response),
        statusCode: response.statusCode,
      );
    }
  }

  Future<void> revokeCentralUserRole(String userId, String assignmentId) async {
    final response = await _authorizedRequest(
      'DELETE',
      '/admin/utilisateurs/$userId/affectations/$assignmentId',
    );
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw ApiException(
        _errorMessage(response),
        statusCode: response.statusCode,
      );
    }
  }

  Future<void> revokeEstablishmentUserRole(
    String establishmentId,
    String userId,
    String assignmentId,
  ) async {
    final response = await _authorizedRequest(
      'DELETE',
      '/admin/etablissements/$establishmentId/utilisateurs/$userId/affectations/$assignmentId',
    );
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw ApiException(
        _errorMessage(response),
        statusCode: response.statusCode,
      );
    }
  }

  Future<Map<String, dynamic>> establishmentAuditLogs(
    String establishmentId, {
    int page = 1,
    int taille = 50,
    String? action,
    String? ressource,
    String? resultat,
  }) async => _decodeMap(
    await _authorizedRequest(
      'GET',
      '/admin/etablissements/$establishmentId/audit',
      query: {
        'page': '$page',
        'taille': '$taille',
        'action': action,
        'ressource': ressource,
        'resultat': resultat,
      },
    ),
  );
}
