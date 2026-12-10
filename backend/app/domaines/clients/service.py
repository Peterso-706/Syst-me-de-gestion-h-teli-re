"""Service du domaine Clients (EF-RES-001, EF-RES-002)."""

from uuid import UUID

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.base_donnees.modeles.clients import Client
from app.commun.contexte import ContexteUtilisateur
from app.commun.exceptions import ErreurRessourceIntrouvable
from app.domaines.clients.schemas import ClientCreation, ClientMiseAJour


def creer_client(
    db: Session,
    *,
    id_etablissement: UUID,
    donnees: ClientCreation,
    ctx: ContexteUtilisateur | None = None,
) -> tuple[Client, list[UUID]]:
    """Crée un dossier client et signale les doublons potentiels dans le même hôtel (EF-RES-001)."""
    conds = []
    if donnees.email:
        conds.append(func.lower(Client.email) == donnees.email.strip().lower())
    if donnees.telephone:
        conds.append(Client.telephone == donnees.telephone.strip())

    doublons: list[UUID] = []
    if conds:
        doublons = list(
            db.scalars(
                select(Client.id).where(
                    Client.id_etablissement == id_etablissement,
                    or_(*conds),
                )
            ).all()
        )

    client = Client(
        id_etablissement=id_etablissement,
        nom=donnees.nom.strip(),
        prenom=donnees.prenom.strip(),
        email=donnees.email.strip().lower() if donnees.email else None,
        telephone=donnees.telephone.strip() if donnees.telephone else None,
        type_piece=donnees.type_piece,
        numero_piece=donnees.numero_piece,
        nationalite=donnees.nationalite,
        adresse=donnees.adresse,
        notes_internes=donnees.notes_internes,
        cree_par=ctx.utilisateur.id if ctx else None,
        modifie_par=ctx.utilisateur.id if ctx else None,
    )
    db.add(client)
    db.commit()
    db.refresh(client)
    return client, doublons


def rechercher_clients(
    db: Session,
    *,
    id_etablissement: UUID,
    recherche: str | None = None,
    decalage: int = 0,
    limite: int = 20,
) -> tuple[list[Client], int]:
    req = select(Client).where(Client.id_etablissement == id_etablissement)
    cnt = select(func.count()).select_from(Client).where(Client.id_etablissement == id_etablissement)

    if recherche and recherche.strip():
        terme = f"%{recherche.strip()}%"
        filtre = or_(
            Client.nom.ilike(terme),
            Client.prenom.ilike(terme),
            Client.email.ilike(terme),
            Client.telephone.ilike(terme),
        )
        req = req.where(filtre)
        cnt = cnt.where(filtre)

    total = db.scalar(cnt) or 0
    elements = list(
        db.scalars(req.order_by(Client.nom, Client.prenom).offset(decalage).limit(limite)).all()
    )
    return elements, total


def modifier_client(
    db: Session,
    *,
    id_etablissement: UUID,
    id_client: UUID,
    donnees: ClientMiseAJour,
    ctx: ContexteUtilisateur,
) -> Client:
    client = db.get(Client, id_client)
    if not client or client.id_etablissement != id_etablissement:
        raise ErreurRessourceIntrouvable("Client introuvable.")
    for champ, val in donnees.model_dump(exclude_unset=True).items():
        setattr(client, champ, val)
    client.modifie_par = ctx.utilisateur.id
    client.version_ligne += 1
    db.commit()
    db.refresh(client)
    return client
