import 'package:material_ui/material_ui.dart';
import 'package:intl/intl.dart';

String formatHtg(dynamic value) {
  final parsed = double.tryParse(value?.toString() ?? '') ?? 0;
  return NumberFormat.currency(
    locale: 'fr_FR',
    symbol: 'HTG',
    decimalDigits: 2,
  ).format(parsed);
}

String formatApiDate(DateTime date) => DateFormat('yyyy-MM-dd').format(date);

String formatDisplayDate(dynamic raw) {
  if (raw == null) return '-';
  final parsed = raw is DateTime ? raw : DateTime.tryParse(raw.toString());
  if (parsed == null) return raw.toString();
  return DateFormat('dd/MM/yyyy').format(parsed);
}

String formatDisplayDateTime(dynamic raw) {
  if (raw == null) return '-';
  final parsed = raw is DateTime ? raw : DateTime.tryParse(raw.toString());
  if (parsed == null) return raw.toString();
  return DateFormat('dd/MM/yyyy HH:mm').format(parsed.toLocal());
}

Color statusColor(String status) {
  switch (status.toUpperCase()) {
    case 'CONFIRMEE':
    case 'CONFIRME':
    case 'PROPRE':
    case 'DISPONIBLE':
    case 'ACTIF':
    case 'OUVERTE':
    case 'PAYEE':
    case 'VERIFIEE':
    case 'VALIDEE':
    case 'RESOLUE':
    case 'SERVIE':
    case 'SUCCES':
      return const Color(0xFF1B6B5B);
    case 'EN_ATTENTE':
    case 'A_NETTOYER':
    case 'EN_NETTOYAGE':
    case 'EN_INSPECTION':
    case 'EN_PREPARATION':
    case 'SOUMISE':
    case 'PARTIELLE':
    case 'CONGE':
      return const Color(0xFFB45309);
    case 'EN_COURS':
    case 'OCCUPEE':
    case 'EMISE':
    case 'FACTUREE':
      return const Color(0xFF1D4ED8);
    case 'ANNULEE':
    case 'EXPIREE':
    case 'NON_PRESENTE':
    case 'HORS_SERVICE':
    case 'MAINTENANCE':
    case 'BLOQUEE':
    case 'FERMEE':
    case 'INACTIF':
    case 'ECHEC':
    case 'URGENTE':
    case 'HAUTE':
      return const Color(0xFFB91C1C);
    default:
      return const Color(0xFF475569);
  }
}

String statusLabel(String status) {
  switch (status.toUpperCase()) {
    case 'EN_ATTENTE':
      return 'En attente';
    case 'CONFIRMEE':
      return 'Confirmée';
    case 'CONFIRME':
      return 'Confirmé';
    case 'EN_COURS':
      return 'En cours';
    case 'TERMINEE':
      return 'Terminée';
    case 'ANNULEE':
      return 'Annulée';
    case 'EXPIREE':
      return 'Expirée';
    case 'NON_PRESENTE':
      return 'Non-présenté';
    case 'PROPRE':
      return 'Propre';
    case 'A_NETTOYER':
      return 'À nettoyer';
    case 'EN_NETTOYAGE':
      return 'En nettoyage';
    case 'EN_INSPECTION':
      return 'En inspection';
    case 'OCCUPEE':
      return 'Occupée';
    case 'MAINTENANCE':
      return 'Maintenance';
    case 'DISPONIBLE':
      return 'Disponible';
    case 'BLOQUEE':
      return 'Bloquée';
    case 'HORS_SERVICE':
      return 'Hors service';
    case 'A_FAIRE':
      return 'À faire';
    case 'VERIFIEE':
      return 'Vérifiée';
    case 'OUVERTE':
      return 'Ouverte';
    case 'FERMEE':
      return 'Fermée';
    case 'EN_PREPARATION':
      return 'En préparation';
    case 'SERVIE':
      return 'Servie';
    case 'FACTUREE':
      return 'Facturée';
    case 'MOBILE_MONEY':
      return 'Mobile Money';
    case 'ESPECES':
      return 'Espèces';
    case 'CARTE':
      return 'Carte';
    case 'VIREMENT':
      return 'Virement';
    case 'CHEQUE':
      return 'Chèque';
    default:
      return status.replaceAll('_', ' ');
  }
}
