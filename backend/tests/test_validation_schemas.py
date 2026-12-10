from decimal import Decimal

import pytest
from pydantic import ValidationError
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from app.base_donnees.base import Base
from app.base_donnees.modeles.hebergement import CategorieChambre, Chambre
from app.base_donnees.modeles.organisation import CompteurSequence, Entreprise, Etablissement
from app.commun.codes import generer_code_sequentiel, prochain_numero_chambre
from app.domaines.chambres.schemas import CategorieChambreCreation, CategorieChambreMiseAJour
from app.domaines.clients.schemas import ClientCreation
from app.domaines.etablissements.schemas import ParametreEtablissementRequete
from app.domaines.finances.schemas import CaisseCreation, MouvementCaisseCreation
from app.domaines.reservations.schemas import ReservationCreation


def _session_test() -> Session:
    engine = create_engine("sqlite+pysqlite:///:memory:")
    Base.metadata.create_all(
        engine,
        tables=[
            Entreprise.__table__,
            Etablissement.__table__,
            CompteurSequence.__table__,
            CategorieChambre.__table__,
            Chambre.__table__,
        ],
    )
    return Session(engine)


def test_numeric_inputs_reject_letters_and_unsupported_precision() -> None:
    with pytest.raises(ValidationError):
        MouvementCaisseCreation(
            type_mouvement="ENCAISSEMENT",
            sens="ENTREE",
            montant_htg="dix",
            motif="Paiement client",
        )

    with pytest.raises(ValidationError):
        MouvementCaisseCreation(
            type_mouvement="ENCAISSEMENT",
            sens="ENTREE",
            montant_htg="10.001",
            motif="Paiement client",
        )


def test_code_fields_are_server_generated_not_client_supplied() -> None:
    with pytest.raises(ValidationError):
        CaisseCreation.model_validate({"code": "MANUEL", "nom": "Caisse"})


@pytest.mark.parametrize(
    ("type_valeur", "valeur"),
    [
        ("ENTIER", "deux"),
        ("BOOLEEN", "oui"),
        ("DECIMAL", "NaN"),
        ("JSON", "Infinity"),
    ],
)
def test_typed_parameters_reject_invalid_values(type_valeur: str, valeur: str) -> None:
    with pytest.raises(ValidationError):
        ParametreEtablissementRequete(
            cle="occupation",
            valeur=valeur,
            type_valeur=type_valeur,
        )


def test_typed_parameters_reject_empty_key_or_value() -> None:
    with pytest.raises(ValidationError):
        ParametreEtablissementRequete(cle="   ", valeur="valeur")

    with pytest.raises(ValidationError):
        ParametreEtablissementRequete(cle="cle", valeur="")


def test_phone_fields_reject_letters() -> None:
    with pytest.raises(ValidationError):
        ClientCreation(nom="Jean", prenom="Luc", telephone="509APPEL")


def test_common_text_limit_and_cross_field_validation() -> None:
    with pytest.raises(ValidationError):
        ClientCreation(nom="N" * 10_001, prenom="Luc")

    with pytest.raises(ValidationError):
        CategorieChambreCreation(
            nom="Familiale",
            capacite_adultes=2,
            capacite_enfants=2,
            capacite_max=3,
            tarif_base_htg=Decimal("1000.00"),
        )

    with pytest.raises(ValidationError):
        CategorieChambreMiseAJour(capacite_max=None)

    chambre_id = "00000000-0000-0000-0000-000000000001"
    client_id = "00000000-0000-0000-0000-000000000002"
    with pytest.raises(ValidationError):
        ReservationCreation(
            id_client=client_id,
            ids_chambres=[chambre_id, chambre_id],
            date_arrivee="2026-12-10",
            date_depart="2026-12-11",
        )


def test_code_sequence_increments_and_skips_existing_values() -> None:
    with _session_test() as db:
        entreprise = Entreprise(raison_sociale="Hôtel Exemple")
        db.add(entreprise)
        db.flush()
        etablissement = Etablissement(
            id_entreprise=entreprise.id,
            code="HOTELA",
            nom="Hôtel Exemple",
            adresse="Port-au-Prince",
        )
        db.add(etablissement)
        db.flush()

        used = {"CAI-HOTELA-0001"}

        def code_existe(code: str) -> bool:
            return code in used

        first = generer_code_sequentiel(
            db,
            nom="caisse",
            prefixe="CAI-HOTELA",
            id_etablissement=etablissement.id,
            existe=code_existe,
        )
        second = generer_code_sequentiel(
            db,
            nom="caisse",
            prefixe="CAI-HOTELA",
            id_etablissement=etablissement.id,
            existe=code_existe,
        )

        assert first == "CAI-HOTELA-0002"
        assert second == "CAI-HOTELA-0003"


def test_room_numbers_continue_after_existing_numeric_room() -> None:
    with _session_test() as db:
        entreprise = Entreprise(raison_sociale="Hôtel Exemple")
        db.add(entreprise)
        db.flush()
        etablissement = Etablissement(
            id_entreprise=entreprise.id,
            code="HOTELA",
            nom="Hôtel Exemple",
            adresse="Port-au-Prince",
        )
        db.add(etablissement)
        db.flush()
        categorie = CategorieChambre(
            id_etablissement=etablissement.id,
            code="CAT-HOTELA-0001",
            nom="Standard",
            tarif_base_htg=Decimal("1000.00"),
        )
        db.add(categorie)
        db.flush()
        db.add_all(
            [
                Chambre(
                    id_etablissement=etablissement.id,
                    id_categorie=categorie.id,
                    numero="101",
                ),
                Chambre(
                    id_etablissement=etablissement.id,
                    id_categorie=categorie.id,
                    numero="208",
                ),
            ]
        )
        db.flush()

        assert prochain_numero_chambre(db, id_etablissement=etablissement.id) == "209"
        assert prochain_numero_chambre(db, id_etablissement=etablissement.id) == "210"
