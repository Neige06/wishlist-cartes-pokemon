
(() => {
    const API = "https://api.tcgdex.net/v2/fr/cards";
    const TAILLE_PAGE = 24;

    const recherche = document.getElementById("recherche");
    const boutonRecherche = document.getElementById("bouton-recherche");
    const boutonEnvies = document.getElementById("bouton-envies");
    const boutonPlus = document.getElementById("bouton-plus");
    const grille = document.getElementById("grille-cartes");
    const message = document.getElementById("message");
    const titre = document.getElementById("titre-resultats");
    const compteur = document.getElementById("compteur-resultats");
    const compteurEnvies = document.getElementById("compteur-envies");
    const boutonPartager = document.getElementById("bouton-partager");

    let page = 1;
    let cartesChargees = [];
    let cartesEnAttente = [];
    let envies = [];
    let chargement = false;
    let afficherEnvies = false;
    let rechercheActuelle = "";
    let modePartage = false;
    let finCatalogue = false;

    try {
        envies = JSON.parse(localStorage.getItem("pokemon-envies") || "[]");
        if (!Array.isArray(envies)) envies = [];
    } catch {
        envies = [];
    }

    function imageCarte(carte) {
        return carte.image ? `${carte.image}/low.webp` : "";
    }

    function carteComplete(carte) {
        return Boolean(
            carte?.id &&
            carte?.name &&
            carte?.localId &&
            carte?.category &&
            carte?.rarity &&
            carte?.set?.name &&
            carte?.image
        );
    }

    function imageExiste(url) {
        return new Promise(resolve => {
            const image = new Image();
            image.onload = () => resolve(true);
            image.onerror = () => resolve(false);
            image.src = url;
        });
    }

    async function verifierCarte(carte) {
        try {
            const reponse = await fetch(`${API}/${encodeURIComponent(carte.id)}`);
            if (!reponse.ok) return null;

            const details = await reponse.json();
            if (!carteComplete(details)) return null;

            if (!await imageExiste(imageCarte(details))) return null;

            return details;
        } catch {
            return null;
        }
    }

    function sauvegarderEnvies() {
    localStorage.setItem("pokemon-envies", JSON.stringify(envies));
    compteurEnvies.textContent = envies.length;
    }

    function actualiserTexteBoutonEnvies() {
        const texte = [...boutonEnvies.childNodes].find(
            noeud => noeud.nodeType === Node.TEXT_NODE && noeud.textContent.trim()
        );
    
        if (texte) {
            texte.textContent = afficherEnvies
                ? "Retour au catalogue "
                : "Ma liste d'envies ";
        }
    }
    
    function afficherCartes(cartes) {
    grille.replaceChildren();
    message.hidden = cartes.length > 0;

        if (!cartes.length) {
            message.textContent = afficherEnvies
                ? "Ta liste d'envies est vide."
                : "Aucune carte trouvée.";
            return;
        }

        cartes.forEach(carte => {
            const article = document.createElement("article");
            article.className = "carte-pokemon";

            const image = document.createElement("img");
            image.src = imageCarte(carte);
            image.alt = carte.name;
            image.loading = "lazy";
            image.onerror = () => {
                article.remove();
            };

            const contenu = document.createElement("div");
            contenu.className = "infos-carte";

            const nom = document.createElement("h3");
            nom.textContent = carte.name;

            const numero = document.createElement("p");
            numero.className = "details-carte";
            numero.textContent = `N° ${carte.localId}`;

            const bouton = document.createElement("button");
            bouton.type = "button";
            bouton.hidden = modePartage;
            bouton.className = "bouton-envie";

            function actualiserBouton() {
                const ajoutee = envies.some(item => item.id === carte.id);
                bouton.textContent = ajoutee
                    ? "Dans ma liste"
                    : "Ajouter aux envies";
                bouton.classList.toggle("est-ajoutee", ajoutee);
            }

            bouton.addEventListener("click", () => {
                const index = envies.findIndex(item => item.id === carte.id);

                if (index >= 0) {
                    envies.splice(index, 1);
                } else {
                    envies.push(carte);
                }

                sauvegarderEnvies();
                actualiserBouton();

                if (afficherEnvies) {
                    afficherCartes(envies);
                    compteur.textContent = `${envies.length} cartes dans ma liste`;
                }
            });

            actualiserBouton();
            contenu.append(nom, numero, bouton);
            article.append(image, contenu);
            grille.append(article);
        });
    }

    async function chargerCartes(nouvelleRecherche = false) {
        if (chargement) return;

        if (nouvelleRecherche) {
            page = 1;
            cartesChargees = [];
            cartesEnAttente = [];
            finCatalogue = false;
            rechercheActuelle = recherche.value.trim();
        }

        afficherEnvies = false;
        boutonEnvies.setAttribute("aria-pressed", "false");
        titre.textContent = rechercheActuelle
            ? `Résultats pour « ${rechercheActuelle} »`
            : "Cartes >.<";

        chargement = true;
        boutonRecherche.disabled = true;
        boutonPlus.disabled = true;
        message.hidden = false;
        message.textContent = "Vérification des cartes...";
        compteur.textContent = "Chargement...";

        try {
            const nouvellesCartes = [];

            while (
                nouvellesCartes.length < TAILLE_PAGE &&
                (cartesEnAttente.length > 0 || !finCatalogue)
            ) {
                if (cartesEnAttente.length > 0) {
                    nouvellesCartes.push(
                        ...cartesEnAttente.splice(
                            0,
                            TAILLE_PAGE - nouvellesCartes.length
                        )
                    );
                    continue;
                }

                const params = new URLSearchParams({
                    "pagination:page": page,
                    "pagination:itemsPerPage": TAILLE_PAGE
                });

                if (rechercheActuelle) {
                    params.set("name", rechercheActuelle);
                }

                const reponse = await fetch(`${API}?${params}`);
                if (!reponse.ok) throw new Error("Erreur API");

                const cartes = await reponse.json();

                if (!cartes.length) {
                    finCatalogue = true;
                    break;
                }

                page++;

                const resultats = await Promise.all(
                    cartes.map(carte => verifierCarte(carte))
                );

                cartesEnAttente.push(...resultats.filter(Boolean));

                if (cartes.length < TAILLE_PAGE) {
                    finCatalogue = true;
                }
            }

            cartesChargees = nouvelleRecherche
                ? nouvellesCartes
                : cartesChargees.concat(nouvellesCartes);

            afficherCartes(cartesChargees);
            compteur.textContent = `${cartesChargees.length} cartes affichées`;

            boutonPlus.hidden =
                finCatalogue && cartesEnAttente.length === 0;

        } catch (erreur) {
            message.hidden = false;
            message.textContent =
                "Impossible de charger les cartes. Vérifie ta connexion Internet.";
            boutonPlus.hidden = true;
        } finally {
            chargement = false;
            boutonRecherche.disabled = false;
            boutonPlus.disabled = false;
        }
    }

    boutonRecherche.addEventListener("click", () => chargerCartes(true));

    recherche.addEventListener("keydown", event => {
        if (event.key === "Enter") chargerCartes(true);
    });

    boutonPlus.addEventListener("click", () => {
        if (!chargement) chargerCartes();
    });

    boutonEnvies.addEventListener("click", () => {
        afficherEnvies = !afficherEnvies;
        actualiserTexteBoutonEnvies();
        document.querySelector(".recherche-cartes").hidden = afficherEnvies;
        document.querySelector("h1").hidden = afficherEnvies;

        boutonEnvies.setAttribute("aria-pressed", String(afficherEnvies));
        titre.textContent = afficherEnvies
            ? "Ma liste d'envies"
            : "Cartes >.<";

        compteur.textContent = afficherEnvies
            ? `${envies.length} cartes dans ma liste`
            : `${cartesChargees.length} cartes affichées`;

        boutonPlus.hidden =
            afficherEnvies || (finCatalogue && cartesEnAttente.length === 0);

        afficherCartes(afficherEnvies ? envies : cartesChargees);
    });

    async function chargerListePartagee(ids) {
        modePartage = true;

        document.querySelector(".recherche-cartes").hidden = true;
        document.querySelector("h1").hidden = true;
        boutonEnvies.hidden = true;
        boutonPlus.hidden = true;
        boutonPartager.hidden = true;

        titre.textContent = "Les cartes préféré de ton ami";
        message.hidden = false;
        message.textContent = "Chargement de la liste...";
        compteur.textContent = "Chargement...";

        try {
            const resultats = await Promise.all(
                ids.map(async id => {
                    try {
                        const reponse = await fetch(
                            `${API}/${encodeURIComponent(id)}`
                        );

                        if (!reponse.ok) return null;

                        const carte = await reponse.json();

                        if (!carteComplete(carte)) return null;
                        if (!await imageExiste(imageCarte(carte))) return null;

                        return carte;
                    } catch {
                        return null;
                    }
                })
            );

            const cartes = resultats.filter(Boolean);

            afficherCartes(cartes);
            compteur.textContent = `${cartes.length} cartes partagées`;

            if (!cartes.length) {
                message.textContent = "Aucune carte complète n'a pu être chargée.";
            }
        } catch {
            message.hidden = false;
            message.textContent =
                "Impossible de charger la liste partagée. Vérifie ta connexion.";
            compteur.textContent = "";
        }
    }

    boutonPartager.addEventListener("click", async () => {
        const ids = envies.map(carte => carte.id).filter(Boolean);

        if (!ids.length) {
            alert("Ajoute d'abord des cartes à ta liste d'envies !");
            return;
        }

        const url =
            `${window.location.origin}${window.location.pathname}` +
            `#partage=${encodeURIComponent(ids.join(","))}`;

        try {
            await navigator.clipboard.writeText(url);
            alert("Lien copié ! Tu peux l'envoyer à ton ami.");
        } catch {
            window.prompt("Copie ce lien pour le partager :", url);
        }
    });

    compteurEnvies.textContent = envies.length;

    const parametresPartage = new URLSearchParams(
        window.location.hash.slice(1)
    );

    const idsPartage = (
        parametresPartage.get("partage") || ""
    ).split(",").filter(Boolean);

    if (idsPartage.length > 0) {
        chargerListePartagee(idsPartage);
    } else {
        chargerCartes(true);
    }

})();
